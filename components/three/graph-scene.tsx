"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { FORBIDDEN, isAllowed, NODES, type NodeId } from "@/lib/graphlock/graph";
import { lettering, plate, polygon, flat } from "./geometry";
import { createMaterials } from "./materials";
import { Part } from "./part";
import type { RobotGeometry } from "./robot-geometry";
import { PLACE } from "./scenes";
import { live } from "./stage-store";
import { useSceneRoot } from "./use-scene-root";

/** The same layout as the 2D graph, with a little depth. */
const POSITION = Object.fromEntries(
  NODES.map((id, i) => {
    const a = Math.PI / 2 - (i / 6) * Math.PI * 2;
    return [id, new THREE.Vector3(Math.cos(a) * 1.02, Math.sin(a) * 0.95, [0.16, -0.12, 0.1, -0.16, 0.12, -0.1][i])];
  }),
) as Record<NodeId, THREE.Vector3>;

const PAIRS = NODES.flatMap((a, i) => NODES.slice(i + 1).map((b) => [a, b] as const));
const TRAIL = 16;
const UP = new THREE.Vector3(0, 1, 0);
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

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

/** Working values, kept to avoid new objects every frame. */
const work = { v: new THREE.Vector3(), m: new THREE.Matrix4(), c: new THREE.Color(), q: new THREE.Quaternion(), s: new THREE.Vector3() };

export function GraphScene({ geometry, reduced }: { geometry: RobotGeometry; reduced: boolean }) {
  const { root, active } = useSceneRoot("graph");
  const [materials] = useState(() => createMaterials());
  const nodes = useRef<(THREE.Group | null)[]>([]);
  const badges = useRef<(THREE.Group | null)[]>([]);
  const path = useRef<THREE.InstancedMesh>(null);
  const second = useRef<THREE.InstancedMesh>(null);
  const trail = useRef<THREE.InstancedMesh>(null);
  const motion = useRef({ key: "", since: 0, from: null as NodeId | null, heat: [0, 0, 0, 0, 0, 0] });

  const kit = useMemo(() => {
    const light = () => new THREE.MeshBasicMaterial({ toneMapped: false });
    const edges = PAIRS.filter(([a, b]) => isAllowed(a, b)).map(([a, b]) => between(POSITION[a], POSITION[b], 0.0065));
    const dashes = FORBIDDEN.flatMap(([a, b]) =>
      Array.from({ length: 9 }, (_, i) => between(POSITION[a], POSITION[b], 0.007, (i + 0.25) / 9, (i + 0.7) / 9)),
    );
    const cross = plate(flat, polygon([[-0.012, 0.012], [-0.012, 0.075], [0.012, 0.075], [0.012, 0.012], [0.075, 0.012], [0.075, -0.012], [0.012, -0.012], [0.012, -0.075], [-0.012, -0.075], [-0.012, -0.012], [-0.075, -0.012], [-0.075, 0.012]]), { depth: 0.025, bevel: 0.004, closed: true }).rotateZ(Math.PI / 4);
    return {
      edges,
      dashes,
      cross,
      crosses: FORBIDDEN.map(([a, b]) => POSITION[a].clone().add(POSITION[b]).multiplyScalar(0.5)),
      digits: [1, 2, 3, 4, 5, 6].map((n) => lettering(String(n), 0.075, 0.95, 0.006)),
      nodes: NODES.map(light),
      energy: light(),
      digit: light(),
      pathLight: light(),
      secondLight: new THREE.MeshBasicMaterial({ color: "#ece8e1" }),
      forbidden: new THREE.MeshBasicMaterial({ color: "#ff4d4d" }),
    };
  }, []);

  useFrame(({ clock }, rawDelta) => {
    if (!root.current?.visible) return;
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    const view = live.graph;
    const { v, m, c, q, s } = work;
    const go = motion.current;
    const key = view ? `${view.path.join("")}${view.step ?? ""}` : "";
    if (key !== go.key) {
      const at = view?.step && view.step !== "VIC" && view.step !== "VERNAM" ? view.path.indexOf(view.step) : -1;
      Object.assign(go, { key, since: t, from: at > 0 ? view!.path[at - 1] : null });
    }
    // The energy needs half a second to reach the current node.
    const k = reduced ? 1 : Math.min(1, (t - go.since) / 0.5);
    const step = view?.step;
    const reached = !view || step === "VIC" ? 0 : !step ? 0 : step === "VERNAM" ? 5 : view.path.indexOf(step);

    if (!reduced) root.current.rotation.set(Math.sin(t * 0.31) * 0.05 - live.pointer.y * 0.06, Math.sin(t * 0.23) * 0.14 + live.pointer.x * 0.1, 0);

    NODES.forEach((id, i) => {
      const on = step === id ? smooth(k) : step === "VERNAM" ? 0.6 : 0;
      go.heat[i] += (on - go.heat[i]) * (1 - Math.exp(-10 * dt));
      nodes.current[i]?.scale.setScalar(4.4 * (1 + go.heat[i] * 0.16));
      kit.nodes[i].color.set("#ff6a1a").multiplyScalar(0.95 + go.heat[i] * 1.5);
      const badge = badges.current[i];
      if (badge) {
        const order = view ? view.path.indexOf(id) : -1;
        badge.visible = order >= 0;
        badge.children.forEach((d, n) => (d.visible = n === order || n === 6));
      }
    });
    kit.digit.color.set("#08090b");
    kit.pathLight.color.set("#ffffff");
    kit.energy.color.set("#ffb27a").multiplyScalar(2);

    for (const [mesh, route, offset] of [[path.current, view?.path, 0], [second.current, view?.second, 0.05]] as const) {
      if (!mesh) continue;
      for (let i = 0; i < 5; i++) {
        if (!route) {
          mesh.setMatrixAt(i, hidden);
          continue;
        }
        const [a, b] = [POSITION[route[i]].clone(), POSITION[route[i + 1]].clone()];
        a.z += offset;
        b.z += offset;
        mesh.setMatrixAt(i, between(a, b, offset ? 0.009 : i < reached ? 0.019 : 0.012));
        if (!offset) mesh.setColorAt(i, i < reached ? c.set("#ff6a1a").multiplyScalar(i === reached - 1 ? 1 + k * 0.7 : 1.7) : c.set("#c98a55").multiplyScalar(0.55));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    if (trail.current) {
      const n = live.quality < 2 ? TRAIL / 2 : TRAIL;
      for (let i = 0; i < TRAIL; i++) {
        let on = i < n && !!step;
        if (step === "VIC") {
          const a = Math.PI / 2 - (reduced ? 0 : t * 2.6 - i * 0.07);
          v.set(Math.cos(a) * 1.32, Math.sin(a) * 1.23, 0);
        } else if (step === "VERNAM") {
          const x = ((i / n + (reduced ? 0 : t * 0.35)) % 1) * 2 - 1;
          v.set(x * 1.3, x * (i % 2 ? 0.9 : -0.9), 0.3);
        } else if (step) {
          const own = Math.max(0, k - i * 0.035);
          const end = POSITION[step];
          v.copy(go.from ? POSITION[go.from] : v.set(0, 0, 0.2)).lerp(end, smooth(own));
          v.z += 0.02;
          on &&= k < 1 || i === 0;
          if (k >= 1) on = false;
        }
        trail.current.setMatrixAt(i, on ? m.compose(v, q.identity(), s.setScalar(step === "VERNAM" ? 0.022 : 0.045 * (1 - i / n))) : hidden);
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
      <group ref={root} visible={active}>
        <instancedMesh ref={still(kit.edges)} args={[undefined, undefined, kit.edges.length]} material={materials.satin} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 10]} />
        </instancedMesh>
        <instancedMesh ref={still(kit.dashes)} args={[undefined, undefined, kit.dashes.length]} material={kit.forbidden} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 10]} />
        </instancedMesh>
        {kit.crosses.map((p, i) => (
          <mesh key={i} position={[p.x, p.y, p.z + 0.03]} geometry={kit.cross} material={kit.forbidden} />
        ))}
        <instancedMesh ref={path} args={[undefined, undefined, 5]} material={kit.pathLight} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 16]} />
        </instancedMesh>
        <instancedMesh ref={second} args={[undefined, undefined, 5]} material={kit.secondLight} frustumCulled={false}>
          <cylinderGeometry args={[1, 1, 1, 16]} />
        </instancedMesh>
        {geometry.nodes.map((node, i) => (
          <group key={NODES[i]} position={POSITION[NODES[i]]}>
            <group ref={(el) => void (nodes.current[i] = el)} scale={4.4}>
              <Part part={node.body} materials={materials} />
              <mesh geometry={node.mark} material={kit.nodes[i]} />
            </group>
            <group ref={(el) => void (badges.current[i] = el)} position={[-0.19, 0.17, 0.1]} visible={false}>
              {kit.digits.map((g, n) => (
                <mesh key={n} geometry={g} material={kit.digit} position={[0, 0, 0.0145]} />
              ))}
              <mesh material={materials.copper} rotation-x={Math.PI / 2}>
                <cylinderGeometry args={[0.062, 0.066, 0.028, 48]} />
              </mesh>
            </group>
          </group>
        ))}
        <instancedMesh ref={trail} args={[undefined, undefined, TRAIL]} material={kit.energy} frustumCulled={false}>
          <sphereGeometry args={[1, 20, 14]} />
        </instancedMesh>
      </group>
    </group>
  );
}
