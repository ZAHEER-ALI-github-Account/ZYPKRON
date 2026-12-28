"use client";

import { useFrame } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { FORBIDDEN, isAllowed, NODES, type NodeId } from "@/lib/graphlock/graph";
import { CIPHER_NAME } from "@/lib/steps";
import { loadGraph } from "./load-geometry";
import { createSteel } from "./materials";
import { Part } from "./part";
import { PLACE } from "./scenes";
import { live } from "./stage-store";
import { useSceneRoot } from "./use-scene-root";

/** The same layout as the 2D graph, with a little depth. */
const POSITION = Object.fromEntries(
  NODES.map((id, i) => {
    const a = Math.PI / 2 - (i / 6) * Math.PI * 2;
    return [id, new THREE.Vector3(Math.cos(a) * 1.0, Math.sin(a) * 0.96, [0.16, -0.12, 0.1, -0.16, 0.12, -0.1][i])];
  }),
) as Record<NodeId, THREE.Vector3>;

const PAIRS = NODES.flatMap((a, i) => NODES.slice(i + 1).map((b) => [a, b] as const));
const TRAIL = 22;
const UP = new THREE.Vector3(0, 1, 0);
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
const HOT = "#ff6a14";

/** Nodes are drawn larger than they are modelled. Links stop at their sides. */
const SIZE = 1.24;
const EDGE = 0.235;

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Matrix for a unit cylinder between two points. */
function between(a: THREE.Vector3, b: THREE.Vector3, radius: number, from = 0, to = 1) {
  const [p, q] = [a.clone().lerp(b, from), a.clone().lerp(b, to)];
  const dir = q.clone().sub(p);
  const length = dir.length();
  return new THREE.Matrix4().compose(
    p.add(q).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize()),
    new THREE.Vector3(radius, length, radius),
  );
}

/** A link that ends at the sides of its two nodes. */
function link(a: THREE.Vector3, b: THREE.Vector3, radius: number) {
  const cut = EDGE / a.distanceTo(b);
  return between(a, b, radius, cut, 1 - cut);
}

/** A small engraved plate with the name of the cipher. */
function namePlate(text: string) {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [512, 104];
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const draw = () => {
    const g = canvas.getContext("2d");
    if (!g) return;
    g.clearRect(0, 0, 512, 104);
    g.fillStyle = "#1b1d20";
    g.beginPath();
    for (const [x, y] of [[2, 2], [482, 2], [510, 30], [510, 102], [30, 102], [2, 74]]) g.lineTo(x, y);
    g.closePath();
    g.fill();
    g.strokeStyle = "#6a7077";
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = "#f2f0ec";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `600 74px ${getComputedStyle(document.documentElement).getPropertyValue("--font-chakra") || "sans-serif"}`;
    g.fillText(text, 256, 56, 470);
    texture.needsUpdate = true;
  };
  draw();
  void document.fonts.ready.then(draw);
  return new THREE.MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false });
}

/** Working values, kept to avoid new objects every frame. */
const work = { v: new THREE.Vector3(), m: new THREE.Matrix4(), c: new THREE.Color(), q: new THREE.Quaternion(), s: new THREE.Vector3() };

export function GraphScene({ reduced }: { reduced: boolean }) {
  const geometry = use(loadGraph());
  const { root } = useSceneRoot("graph");
  const [materials] = useState(createSteel);
  const nodes = useRef<(THREE.Group | null)[]>([]);
  const badges = useRef<(THREE.Group | null)[]>([]);
  const plates = useRef<(THREE.Mesh | null)[]>([]);
  const path = useRef<THREE.InstancedMesh>(null);
  const second = useRef<THREE.InstancedMesh>(null);
  const trail = useRef<THREE.InstancedMesh>(null);
  const motion = useRef({ key: "", since: 0, time: 0, from: null as NodeId | null, heat: [0, 0, 0, 0, 0, 0], rounds: [0, 0, 0, 0] });

  const kit = useMemo(() => {
    const light = () => new THREE.MeshBasicMaterial({ toneMapped: false });
    return {
      edges: PAIRS.filter(([a, b]) => isAllowed(a, b)).map(([a, b]) => link(POSITION[a], POSITION[b], 0.0085)),
      dashes: FORBIDDEN.flatMap(([a, b]) => Array.from({ length: 7 }, (_, i) => between(POSITION[a], POSITION[b], 0.0085, (i + 0.25) / 7, (i + 0.72) / 7))),
      stops: FORBIDDEN.map(([a, b]) => POSITION[a].clone().add(POSITION[b]).multiplyScalar(0.5)),
      names: NODES.map((id) => namePlate(CIPHER_NAME[id])),
      lines: NODES.map(light),
      marks: NODES.map(light),
      rounds: [0, 1, 2, 3].map(light),
      energy: light(),
      digit: new THREE.MeshBasicMaterial({ color: "#f2f0ec", toneMapped: false }),
      pathLight: light(),
      secondLight: new THREE.MeshBasicMaterial({ color: "#f2f0ec", toneMapped: false }),
      forbidden: new THREE.MeshBasicMaterial({ color: "#ff4a45", toneMapped: false }),
    };
  }, []);
  useEffect(
    () => () =>
      kit.names.forEach((n) => {
        n.map?.dispose();
        n.dispose();
      }),
    [kit],
  );

  useFrame(({ size }, rawDelta) => {
    if (!root.current?.visible) return;
    const dt = Math.min(Math.max(rawDelta, 0), 0.05);
    const view = live.graph;
    const { v, m, c, q, s } = work;
    const go = motion.current;
    // Its own clock. The shared one starts again from zero after every pause.
    const t = (go.time += dt);
    const key = view ? `${view.round}${view.path.join("")}${view.step ?? ""}` : "";
    if (key !== go.key) {
      const at = view?.step && view.step !== "VIC" && view.step !== "VERNAM" ? view.path.indexOf(view.step) : -1;
      Object.assign(go, { key, since: t, from: at > 0 ? view!.path[at - 1] : null });
    }
    // The energy needs half a second to reach the current node.
    const k = reduced ? 1 : Math.min(1, (t - go.since) / 0.5);
    const step = view?.step;
    const reached = !step || step === "VIC" ? 0 : step === "VERNAM" ? 5 : view.path.indexOf(step);

    if (!reduced) root.current.rotation.set(Math.sin(t * 0.31) * 0.04 - live.pointer.y * 0.07, Math.sin(t * 0.23) * 0.13 + live.pointer.x * 0.13, 0);

    const glide = 1 - Math.exp(-9 * dt);
    NODES.forEach((id, i) => {
      const order = view ? view.path.indexOf(id) : -1;
      const on = step === id ? smooth(k) : step === "VERNAM" ? 0.7 : 0;
      go.heat[i] += (on - go.heat[i]) * glide;
      const h = go.heat[i];
      nodes.current[i]?.position.setZ(h * 0.09);
      nodes.current[i]?.scale.setScalar(SIZE * (1 + h * 0.09));
      const visited = step && order >= 0 && order <= reached && step !== "VIC";
      kit.lines[i].color.set(HOT).multiplyScalar((visited ? 0.95 : 0.42) + h * 1.1);
      kit.marks[i].color.set("#dfe1e3").multiplyScalar(0.78).lerp(c.set(HOT).multiplyScalar(1.7), Math.max(h, visited ? 0.55 : 0));
      // Names stay readable on a phone.
      plates.current[i]?.scale.setScalar(size.width < 700 ? 1.24 : 1);
      const badge = badges.current[i];
      if (badge) {
        badge.visible = order >= 0;
        badge.children.forEach((d, n) => (d.visible = n === order || n === 6));
      }
    });
    kit.rounds.forEach((light, i) => {
      const on = view && (view.round === i ? 1 : i < view.round ? 0.42 : 0);
      go.rounds[i] += ((on || 0) - go.rounds[i]) * glide;
      light.color.set("#3a3e44").lerp(c.set(HOT).multiplyScalar(1.25), go.rounds[i]);
    });
    kit.pathLight.color.set("#ffffff");
    kit.energy.color.set("#ffb27a").multiplyScalar(1.7);

    for (const [mesh, route, offset] of [[path.current, view?.path, 0], [second.current, view?.second, 0.055]] as const) {
      if (!mesh) continue;
      for (let i = 0; i < 5; i++) {
        if (!route) {
          mesh.setMatrixAt(i, hidden);
          continue;
        }
        const [a, b] = [POSITION[route[i]].clone(), POSITION[route[i + 1]].clone()];
        a.z += offset;
        b.z += offset;
        const whole = !!view?.second;
        mesh.setMatrixAt(i, link(a, b, offset ? 0.0105 : i < reached || whole ? 0.0155 : 0.0115));
        if (!offset) {
          c.set(HOT).multiplyScalar(whole ? 1.1 : i < reached ? (i === reached - 1 ? 0.7 + k * 0.6 : 1.3) : 0.34);
          mesh.setColorAt(i, c);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    if (trail.current) {
      const n = live.quality < 2 ? TRAIL / 2 : TRAIL;
      for (let i = 0; i < TRAIL; i++) {
        let on = i < n && !!step;
        let size = 0.03 * (1 - i / n);
        if (step === "VIC") {
          // The chain step touches every byte, so the energy runs along the arc of this round.
          const span = Math.PI / 2 - 0.12;
          const u = reduced ? 1 - i / n : (((t * 0.55 - i * 0.012) % 1) + 1) % 1;
          const a = Math.PI / 2 - view!.round * (Math.PI / 2) - 0.06 - u * span;
          v.set(Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0.03);
          size *= 0.8;
        } else if (step === "VERNAM") {
          const x = ((i / n + (reduced ? 0 : t * 0.3)) % 1) * 2 - 1;
          v.set(x * 1.3, x * (i % 2 ? 0.45 : -0.45), 0.34);
          size = 0.016;
        } else if (step) {
          const own = Math.max(0, k - i * 0.026);
          v.copy(go.from ? POSITION[go.from] : v.set(0, 0, 0.2)).lerp(POSITION[step], smooth(own));
          v.z += 0.02;
          on &&= k < 1;
        }
        trail.current.setMatrixAt(i, on ? m.compose(v, q.identity(), s.setScalar(size)) : hidden);
      }
      trail.current.instanceMatrix.needsUpdate = true;
    }
  });

  const still = (list: THREE.Matrix4[]) => (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return;
    list.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.instanceMatrix.needsUpdate = true;
  };

  return (
    <group position={PLACE.graph}>
      <group ref={root} visible={false}>
        <group position-z={-0.24}>
          <Part part={geometry.frame} materials={materials} />
          {geometry.rounds.map((g, i) => (
            <mesh key={i} geometry={g} material={kit.rounds[i]} />
          ))}
        </group>
        <instancedMesh ref={still(kit.edges)} args={[undefined, undefined, kit.edges.length]} material={materials.satin} frustumCulled={false} castShadow>
          <cylinderGeometry args={[1, 1, 1, 14]} />
        </instancedMesh>
        <instancedMesh ref={still(kit.dashes)} args={[undefined, undefined, kit.dashes.length]} material={kit.forbidden} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 10]} />
        </instancedMesh>
        {kit.stops.map((p, i) => (
          <group key={i} position={[p.x, p.y, p.z + 0.01]}>
            <mesh geometry={geometry.stop} material={materials.dark} castShadow />
            <mesh geometry={geometry.cross} material={kit.forbidden} position-z={0.022} />
          </group>
        ))}
        <instancedMesh ref={path} args={[undefined, undefined, 5]} material={kit.pathLight} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 16]} />
        </instancedMesh>
        <instancedMesh ref={second} args={[undefined, undefined, 5]} material={kit.secondLight} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 16]} />
        </instancedMesh>
        {geometry.nodes.map((node, i) => (
          <group key={NODES[i]} position={POSITION[NODES[i]]}>
            <group ref={(el) => void (nodes.current[i] = el)}>
              <Part part={node.body} materials={materials} />
              <mesh geometry={node.line} material={kit.lines[i]} />
              <mesh geometry={node.mark} material={kit.marks[i]} />
              <group ref={(el) => void (badges.current[i] = el)} position={[-0.2, 0.17, 0.045]} visible={false}>
                {geometry.digits.map((g, n) => (
                  <mesh key={n} geometry={g} material={kit.digit} position={[0, 0, 0.0145]} />
                ))}
                <mesh material={materials.dark} rotation-x={Math.PI / 2} castShadow>
                  <cylinderGeometry args={[0.052, 0.056, 0.028, 48]} />
                </mesh>
              </group>
            </group>
            <mesh ref={(el) => void (plates.current[i] = el)} material={kit.names[i]} position={[0, -0.325, 0.15]}>
              <planeGeometry args={[0.46, 0.0934]} />
            </mesh>
          </group>
        ))}
        <instancedMesh ref={trail} args={[undefined, undefined, TRAIL]} material={kit.energy} frustumCulled={false}>
          <sphereGeometry args={[1, 20, 14]} />
        </instancedMesh>
      </group>
    </group>
  );
}
