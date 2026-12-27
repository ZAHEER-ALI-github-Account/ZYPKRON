"use client";

import { useFrame } from "@react-three/fiber";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { NODES } from "@/lib/graphlock/graph";
import { createMaterials, type Materials } from "./materials";
import { CORE_CENTRE, NECK, RING_RADII, type PartGeometry, type RobotGeometry } from "./robot-geometry";
import { live, studio, useStage, type RobotState } from "./stage-store";

const { damp, lerp, smoothstep, clamp } = THREE.MathUtils;

const LIGHT: Record<RobotState, string> = {
  idle: "#ff6a1a",
  listening: "#ff7a2a",
  encrypting: "#ff6a1a",
  locked: "#ff6a1a",
  decrypting: "#5cc8ff",
  unlocked: "#5cc8ff",
  denied: "#ff3b3b",
};

/** How far each part travels when the robot is taken apart. */
const SPREAD: Record<string, [number, number, number]> = {
  head: [0, 0.62, 0],
  visor: [0, 0.05, 0.6],
  jaw: [0, -0.16, 0.3],
  neck: [0, 0.3, 0],
  collar: [0, 0.16, -0.12],
  torso: [0, 0, 0],
  back: [0, 0, -0.6],
  doorLeft: [0.62, 0, 0.5],
  doorRight: [-0.62, 0, 0.5],
  shoulderLeft: [0.5, 0.2, 0],
  shoulderRight: [-0.5, 0.2, 0],
  armLeft: [0.55, -0.2, 0],
  armRight: [-0.55, -0.2, 0],
  core: [0, 0, 0.55],
};

const WHITE = new THREE.Color("#ffffff");
const HINGE: [number, number, number] = [0.66, -1.5, 0.26];

function Part({ part, materials }: { part: PartGeometry; materials: Materials }) {
  return part.map(({ material, geometry }) => (
    <mesh
      key={material}
      geometry={geometry}
      material={materials[material]}
      castShadow={material !== "glow" && material !== "glass"}
      receiveShadow={material !== "glow" && material !== "glass"}
    />
  ));
}

export function Robot({ geometry, reduced }: { geometry: RobotGeometry; reduced: boolean }) {
  const [materials] = useState(() => createMaterials());
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);
  const pathname = usePathname();
  const root = useRef<THREE.Group>(null);
  const parts = useRef<Record<string, THREE.Object3D>>({});
  useEffect(() => {
    root.current?.traverse((o) => {
      if (o.name) parts.current[o.name] = o;
    });
  }, []);
  const heart = useRef<THREE.PointLight>(null);
  const eye = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  const spark = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  const scan = useRef<THREE.Mesh>(null);
  const pose = useRef({ open: 0, spread: 0, explode: 0, yaw: 0, pitch: 0, recoil: 0, light: new THREE.Color(LIGHT.idle) });
  const target = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    const state = useStage.getState().robot;
    const p = pose.current;
    const ease = reduced ? 1000 : 1;

    const home = pathname === "/";
    const c = live.chapter;
    // Home: closed, open at chapter 1, nodes apart at 2 and 3, closed again at 4.
    const homeOpen = smoothstep(c, 0.25, 1) * (1 - smoothstep(c, 3.2, 3.95));
    const homeSpread = smoothstep(c, 1.2, 2) * (1 - smoothstep(c, 2.9, 3.35));
    const busy = state === "encrypting" || state === "decrypting";
    const open = studio.open ?? (home ? homeOpen : pathname === "/visualize" || busy ? 1 : 0);
    p.open = damp(p.open, open, 5 * ease, dt);
    p.spread = damp(p.spread, home ? homeSpread : 0, 5 * ease, dt);
    p.explode = damp(p.explode, pathname === "/about" ? live.explode : 0, 5 * ease, dt);
    p.recoil = damp(p.recoil, state === "denied" ? 1 : 0, 9 * ease, dt);

    // The head follows the pointer, but only as far as a neck could turn.
    const attention = state === "listening" ? 0.5 : 1;
    p.yaw = damp(p.yaw, clamp(live.pointer.x, -1, 1) * 0.42 * attention, 3.2 * ease, dt);
    p.pitch = damp(p.pitch, clamp(live.pointer.y, -1, 1) * -0.17 + (state === "listening" ? 0.1 : 0), 3.2 * ease, dt);

    target.set(LIGHT[state]);
    p.light.lerp(target, 1 - Math.exp(-7 * ease * dt));
    // Denied pulses once a second, far below any flashing limit.
    const pulse = state === "denied" && !reduced ? 0.75 + 0.25 * Math.sin(t * Math.PI * 2) : 1;
    materials.glow.color.copy(p.light).multiplyScalar((0.95 + p.open * 0.35) * pulse);
    eye.color.copy(p.light).multiplyScalar(1.85 * pulse);
    spark.color.copy(p.light).lerp(WHITE, 0.45).multiplyScalar(2.4 * pulse);

    for (const [name, group] of Object.entries(parts.current)) {
      const s = SPREAD[name];
      if (group && s) group.position.set(s[0] * p.explode, s[1] * p.explode, s[2] * p.explode);
    }

    const g = parts.current;
    const breath = reduced ? 0 : Math.sin(t * 1.15);
    if (g.robot) {
      g.robot.position.set(0, breath * 0.006, -p.recoil * 0.14);
      g.robot.rotation.x = -p.recoil * 0.05;
    }
    if (g.head) {
      const drift = reduced ? 0 : Math.sin(t * 0.43) * 0.035;
      g.head.rotation.set(p.pitch + breath * 0.008 - p.recoil * 0.12, p.yaw + drift, -p.yaw * 0.08);
    }
    if (g.shoulderLeft && g.shoulderRight) {
      g.shoulderLeft.position.y += breath * 0.007;
      g.shoulderRight.position.y += breath * 0.007;
    }
    if (g.hingeLeft && g.hingeRight) {
      // The doors first lift off the chest, then swing aside.
      const lift = smoothstep(p.open, 0, 0.3);
      const swing = smoothstep(p.open, 0.15, 1);
      g.hingeLeft.position.set(HINGE[0] + lift * 0.05, HINGE[1], HINGE[2] + lift * 0.07);
      g.hingeRight.position.set(-HINGE[0] - lift * 0.05, HINGE[1], HINGE[2] + lift * 0.07);
      g.hingeLeft.rotation.y = swing * 2.15;
      g.hingeRight.rotation.y = -swing * 2.15;
    }

    RING_RADII.forEach((_, i) => {
      const r = g[`ring${i + 1}`];
      if (!r) return;
      const turn = (i % 2 ? -1 : 1) * (0.1 + i * 0.03) * (busy ? 5 : 1);
      if (!reduced) r.rotation.z += turn * dt;
      r.position.z = 0.02 + p.open * i * 0.026 + p.spread * (0.05 + i * 0.05);
      const tilt = p.spread * 0.16 * (i % 2 ? 1 : -1);
      r.rotation.x = tilt;
      r.rotation.y = tilt * 0.6;
    });
    NODES.forEach((id, i) => {
      const n = g[`node${id}`];
      if (!n) return;
      const a = Math.PI / 2 - (i / 6) * Math.PI * 2;
      const r = lerp(0.122, 0.31, p.spread);
      n.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.05 + p.open * 0.06 + p.spread * 0.36);
      n.scale.setScalar(1 + p.spread * 0.75);
    });
    if (g.heart) g.heart.position.z = p.open * 0.05 + p.spread * 0.36;
    if (heart.current) {
      heart.current.color.copy(p.light);
      heart.current.intensity = (0.1 + p.open * 0.45) * pulse;
    }
    if (scan.current) {
      // A brighter point slides along the Z, slowing down at both ends.
      const along = reduced ? 1.5 : (0.5 - 0.5 * Math.cos(t * 0.9)) * (geometry.eyePath.length - 1.001);
      const i = Math.floor(along);
      const [a, b] = [geometry.eyePath[i], geometry.eyePath[i + 1]];
      const k = along - i;
      scan.current.position.set(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
    }
  });

  const part = (p: PartGeometry) => <Part part={p} materials={materials} />;
  const neckBack: [number, number, number] = [-NECK[0], -NECK[1], -NECK[2]];
  const hingeBack = (side: 1 | -1): [number, number, number] => [-HINGE[0] * side, -HINGE[1], -HINGE[2]];

  return (
    <group ref={root} name="robot">
      <group position={NECK}>
        <group name="head">
          <group position={neckBack}>
            <group name="helmet">{part(geometry.helmet)}</group>
            <group name="jaw">{part(geometry.jaw)}</group>
            <group name="face">
              {part(geometry.face)}
              {geometry.eye.map(({ geometry: g }) => (
                <mesh key="eye" geometry={g} material={eye} />
              ))}
              <mesh ref={scan} material={spark}>
                <sphereGeometry args={[0.0095, 24, 16]} />
              </mesh>
            </group>
            <group name="visor">{part(geometry.visor)}</group>
          </group>
        </group>
      </group>
      <group name="neck">{part(geometry.neck)}</group>
      <group name="collar">{part(geometry.collar)}</group>
      <group name="torso">
        {part(geometry.torso)}
        {part(geometry.socket)}
      </group>
      <group name="back">{part(geometry.back)}</group>
      <group name="doorLeft">
        <group name="hingeLeft">
          <group position={hingeBack(1)}>{part(geometry.doorLeft)}</group>
        </group>
      </group>
      <group name="doorRight">
        <group name="hingeRight">
          <group position={hingeBack(-1)}>{part(geometry.doorRight)}</group>
        </group>
      </group>
      <group name="shoulderLeft">{part(geometry.shoulderLeft)}</group>
      <group name="shoulderRight">{part(geometry.shoulderRight)}</group>
      <group name="armLeft">{part(geometry.armLeft)}</group>
      <group name="armRight">{part(geometry.armRight)}</group>
      <group name="core">
        <group position={CORE_CENTRE}>
          {geometry.rings.map((r, i) => (
            <group key={i} name={`ring${i + 1}`}>
              {part(r)}
            </group>
          ))}
          {geometry.nodes.map((n, i) => (
            <group key={i} name={`node${NODES[i]}`}>
              {part(n.body)}
              <mesh geometry={n.mark} material={materials.glow} />
            </group>
          ))}
          <group name="heart">
          <mesh material={materials.copper} position={[0, 0, 0.02]}>
            <torusGeometry args={[0.042, 0.007, 16, 64]} />
          </mesh>
          <mesh material={materials.glow} position={[0, 0, 0.012]}>
            <sphereGeometry args={[0.03, 40, 24]} />
          </mesh>
          <pointLight ref={heart} position={[0, 0, 0.14]} distance={1.5} decay={2} />
          </group>
        </group>
      </group>
    </group>
  );
}
