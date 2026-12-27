"use client";

import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import { NODES, type NodeId } from "@/lib/graphlock/graph";
import type { Moment } from "@/lib/sequence";
import { Halo } from "./halo";
import type { Materials } from "./materials";
import { Part } from "./part";
import { RING_RADII, type CoreGeometry } from "./core-geometry";
import { currentMoment, live, useStage } from "./stage-store";

const { lerp, smoothstep } = THREE.MathUtils;

/** What the body tells the core each frame. */
export interface CorePose {
  open: number;
  spread: number;
  shell: number;
  pulse: number;
  light: THREE.Color;
}

const TRAIL = 26;
const STREAM = 84;
const hot = new THREE.Color("#ffd9a8");
const hidden = new THREE.Matrix4().makeScale(0, 0, 0);

const nodeAngle = (id: NodeId) => Math.PI / 2 - (NODES.indexOf(id) / 6) * Math.PI * 2;

function nodePosition(id: NodeId, pose: CorePose, out: THREE.Vector3) {
  const r = lerp(0.122, 0.31, pose.spread);
  const a = nodeAngle(id);
  return out.set(Math.cos(a) * r, Math.sin(a) * r, 0.05 + pose.open * 0.06 + pose.spread * 0.36);
}

/** Position of the energy in the core. It goes round the ring for VIC, then from node to node. */
function energyAt(m: Moment | null, pose: CorePose, out: THREE.Vector3): boolean {
  if (!m?.step || m.step.step === "VERNAM") return false;
  if (m.step.step === "VIC") {
    const a = Math.PI / 2 - m.k * Math.PI * 2;
    const r = RING_RADII[m.step.round];
    out.set(Math.cos(a) * r, Math.sin(a) * r, 0.075 + pose.open * m.step.round * 0.026);
    return true;
  }
  const from = m.previous && m.previous.step !== "VIC" && m.previous.step !== "VERNAM" ? m.previous.step : null;
  const end = nodePosition(m.step.step, pose, new THREE.Vector3());
  if (from) nodePosition(from, pose, out);
  else out.set(0, 0, end.z);
  out.lerp(end, smoothstep(m.k, 0, 0.75));
  out.z += 0.045;
  return true;
}

const coreGlow = (pose: CorePose) => pose.open * (1 - pose.shell * 0.6) * 0.26;

export function Core({ geometry, materials, pose: poseRef, reduced, moment: momentNow = currentMoment, spark = 0.021, haze = 1 }: {
  geometry: CoreGeometry;
  materials: Materials;
  pose: RefObject<CorePose>;
  reduced: boolean;
  /** What the energy does now, or some seconds earlier. By default, the running animation. */
  moment?: (ago?: number) => Moment | null;
  /** Size of the energy point. */
  spark?: number;
  /** Strength of the soft light around the centre. */
  haze?: number;
}) {
  const rings = useRef<(THREE.Group | null)[]>([]);
  const nodes = useRef<(THREE.Group | null)[]>([]);
  const petals = useRef<(THREE.Group | null)[]>([]);
  const shell = useRef<THREE.Group>(null);
  const heart = useRef<THREE.Group>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const trail = useRef<THREE.InstancedMesh>(null);
  const streams = useRef<THREE.InstancedMesh>(null);
  const lights = useMemo(() => {
    const light = () => new THREE.MeshBasicMaterial({ toneMapped: false });
    return { rings: RING_RADII.map(light), nodes: NODES.map(light), energy: light(), stream: light() };
  }, []);
  const work = useMemo(() => ({ v: new THREE.Vector3(), m: new THREE.Matrix4(), c: new THREE.Color(), q: new THREE.Quaternion(), s: new THREE.Vector3() }), []);
  const heat = useRef({ rings: [0, 0, 0, 0], nodes: [0, 0, 0, 0, 0, 0] });

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const pose = poseRef.current;
    const moment = momentNow();
    const step = moment?.step ?? null;
    const state = useStage.getState().robot;
    const busy = state === "encrypting" || state === "decrypting";
    const { v, m, c, q, s } = work;
    const cool = Math.exp(-5 * dt);

    RING_RADII.forEach((_, i) => {
      const ring = rings.current[i];
      if (!ring) return;
      // Only the ring of the current round spins fast.
      const running = step?.round === i;
      const h = heat.current.rings;
      h[i] = running ? 1 : h[i] * cool;
      const idle = (i % 2 ? -1 : 1) * (0.1 + i * 0.03) * (busy && !moment ? 5 : 1);
      if (!reduced) ring.rotation.z += (idle + (i % 2 ? -1 : 1) * h[i] * 9) * dt;
      ring.position.z = 0.02 + pose.open * i * 0.026 + pose.spread * (0.05 + i * 0.05);
      const tilt = pose.spread * 0.16 * (i % 2 ? 1 : -1);
      ring.rotation.x = tilt;
      ring.rotation.y = tilt * 0.6;
      lights.rings[i].color.copy(pose.light).multiplyScalar((0.95 + pose.open * 0.35) * pose.pulse * (moment ? 0.35 + h[i] * 1.6 : 1));
    });
    NODES.forEach((id, i) => {
      const node = nodes.current[i];
      if (!node) return;
      const h = heat.current.nodes;
      h[i] = step?.step === id ? 1 : h[i] * cool;
      nodePosition(id, pose, node.position);
      node.scale.setScalar(1 + pose.spread * 0.75 + h[i] * 0.3);
      lights.nodes[i].color.copy(pose.light).multiplyScalar((moment ? 0.8 + h[i] * 2.4 : 1.2) * pose.pulse);
    });

    if (heart.current) heart.current.position.z = pose.open * 0.05 + pose.spread * 0.36;
    if (lamp.current) {
      lamp.current.color.copy(pose.light);
      lamp.current.intensity = (0.1 + pose.open * 0.45) * pose.pulse * haze;
    }

    if (shell.current) {
      shell.current.visible = pose.shell > 0.001 && pose.open > 0.001;
      shell.current.rotation.z = (1 - pose.shell) * 1.2;
      petals.current.forEach((p) => {
        if (!p) return;
        const away = 1 - pose.shell;
        p.position.set(away * 0.34, 0, away * 0.4);
        p.rotation.y = away * 1.1;
        p.scale.setScalar(1 - away * 0.55);
      });
    }

    if (trail.current) {
      const count = live.quality < 2 ? TRAIL / 2 : TRAIL;
      lights.energy.color.copy(pose.light).lerp(hot, 0.4).multiplyScalar(1.7);
      for (let i = 0; i < TRAIL; i++) {
        const on = i < count && !!moment && energyAt(momentNow(i * 0.005), pose, v);
        const size = spark * (1 - i / count);
        trail.current.setMatrixAt(i, on ? m.compose(v, q.identity(), s.setScalar(size)) : hidden);
      }
      trail.current.instanceMatrix.needsUpdate = true;
    }
    if (streams.current) {
      const on = step?.step === "VERNAM";
      streams.current.visible = on;
      if (on) {
        // The message and the keystream cross in the middle, where they are combined.
        const fade = Math.sin(Math.min(1, moment!.k * 1.02) * Math.PI);
        for (let i = 0; i < STREAM; i++) {
          const side = i % 2 ? 1 : -1;
          const along = ((i / STREAM + moment!.k * 1.4) % 1) * 2 - 1;
          const wave = Math.sin(along * 9 + clock.elapsedTime * 4 + i) * 0.016;
          v.set(along * 0.52, along * side * 0.42 + wave, 0.36 + (1 - Math.abs(along)) * 0.1);
          streams.current.setMatrixAt(i, m.compose(v, q.identity(), s.setScalar(0.013 * fade * (1.25 - Math.abs(along)))));
          streams.current.setColorAt(i, side > 0 ? c.copy(pose.light).multiplyScalar(2) : c.set("#ece8e1").multiplyScalar(1.5));
        }
        streams.current.instanceMatrix.needsUpdate = true;
        if (streams.current.instanceColor) streams.current.instanceColor.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      {geometry.rings.map((ring, i) => (
        <group key={i} name={`ring${i + 1}`} ref={(el) => void (rings.current[i] = el)}>
          <Part part={ring} materials={materials} glow={lights.rings[i]} />
        </group>
      ))}
      {geometry.nodes.map((node, i) => (
        <group key={i} name={`node${NODES[i]}`} ref={(el) => void (nodes.current[i] = el)}>
          <Part part={node.body} materials={materials} />
          <mesh geometry={node.mark} material={lights.nodes[i]} />
        </group>
      ))}
      <Halo pose={poseRef} position={[0, 0, 0.44]} size={[1.25, 1.25]} strength={(p) => coreGlow(p) * haze} />
      <group ref={heart} name="heart">
        <mesh material={materials.copper} position={[0, 0, 0.02]}>
          <torusGeometry args={[0.042, 0.007, 16, 64]} />
        </mesh>
        <mesh name="core-light" material={materials.glow} position={[0, 0, 0.012]}>
          <sphereGeometry args={[0.03, 40, 24]} />
        </mesh>
        <pointLight ref={lamp} position={[0, 0, 0.14]} distance={1.5} decay={2} />
      </group>
      <group ref={shell} name="shell" visible={false}>
        {NODES.map((id, i) => (
          <group key={id} rotation-z={(i / 6) * Math.PI * 2}>
            <group ref={(el) => void (petals.current[i] = el)}>
              <Part part={geometry.shell} materials={materials} />
            </group>
          </group>
        ))}
      </group>
      <instancedMesh ref={trail} args={[undefined, undefined, TRAIL]} material={lights.energy} frustumCulled={false}>
        <sphereGeometry args={[1, 18, 12]} />
      </instancedMesh>
      <instancedMesh ref={streams} args={[undefined, undefined, STREAM]} material={lights.stream} frustumCulled={false} visible={false}>
        <sphereGeometry args={[1, 14, 10]} />
      </instancedMesh>
    </group>
  );
}
