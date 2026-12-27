"use client";

import { useFrame } from "@react-three/fiber";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Core } from "./core";
import { Halo } from "./halo";
import { createMaterials } from "./materials";
import { Part } from "./part";
import { NECK, type PartGeometry, type RobotGeometry } from "./robot-geometry";
import type { Shell, ShellPart } from "./shell-model";
import { currentMoment, live, studio, useStage, type RobotState } from "./stage-store";
import { useSceneRoot } from "./use-scene-root";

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

const eyeGlow = () => 0.3;

export function Robot({ geometry, shell, reduced }: { geometry: RobotGeometry; shell: Shell; reduced: boolean }) {
  const [materials] = useState(() => createMaterials());
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);
  const pathname = usePathname();
  const { root } = useSceneRoot("robot");
  const parts = useRef<Record<string, THREE.Object3D>>({});
  useEffect(() => {
    root.current?.traverse((o) => {
      if (o.name) parts.current[o.name] ??= o;
    });
  }, [root]);
  const eye = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  // Without the full glow effect, the visor glass would dim the eye. This layer gives the light back.
  const eyeFront = useMemo(
    () => new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0.62, depthWrite: false }),
    [],
  );
  const eyeLayer = useRef<THREE.Group>(null);
  const spark = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  const scan = useRef<THREE.Mesh>(null);
  const pose = useRef({ open: 0, spread: 0, shell: 0, explode: 0, yaw: 0, pitch: 0, recoil: 0, pulse: 1, light: new THREE.Color(LIGHT.idle) });
  const target = useMemo(() => new THREE.Color(), []);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.elapsedTime;
    const state = useStage.getState().robot;
    const p = pose.current;
    const moment = currentMoment();
    const ease = reduced ? 1000 : 1;

    const home = pathname === "/";
    const c = live.chapter;
    // Home: closed, open at chapter 1, nodes apart at 2 and 3, closed again at 4.
    const homeOpen = smoothstep(c, 0.25, 1) * (1 - smoothstep(c, 3.2, 3.95));
    const homeSpread = smoothstep(c, 1.2, 2) * (1 - smoothstep(c, 2.9, 3.35));
    // How it works: apart from the first step, put together again for the last one.
    const about = pathname === "/about" ? live.part : -1;
    const explode = smoothstep(about, -1, 0) * (1 - smoothstep(about, 4.2, 5));
    const aboutNodes = smoothstep(about, 2.3, 3) * (1 - smoothstep(about, 3.2, 3.8));
    if (moment) {
      // The animation decides, so the doors match the trace exactly.
      p.open = moment.open;
      p.shell = moment.shell;
      p.spread = moment.open * 0.55 * (1 - moment.shell);
    } else {
      p.open = damp(p.open, studio.open ?? (home ? homeOpen : explode * 0.3), 5 * ease, dt);
      p.shell = damp(p.shell, smoothstep(about, 3.4, 4), 5 * ease, dt);
      p.spread = damp(p.spread, home ? homeSpread : aboutNodes, 5 * ease, dt);
    }
    p.explode = damp(p.explode, explode, 5 * ease, dt);
    p.recoil = damp(p.recoil, state === "denied" ? 1 : 0, 9 * ease, dt);

    // The head follows the pointer, but only as far as a neck could turn.
    const attention = state === "listening" ? 0.5 : 1;
    p.yaw = damp(p.yaw, clamp(live.pointer.x, -1, 1) * 0.42 * attention, 3.2 * ease, dt);
    p.pitch = damp(p.pitch, clamp(live.pointer.y, -1, 1) * -0.17 + (state === "listening" ? 0.1 : 0), 3.2 * ease, dt);

    target.set(LIGHT[state]);
    p.light.lerp(target, 1 - Math.exp(-7 * ease * dt));
    // Denied pulses once a second, far below any flashing limit.
    const pulse = (p.pulse = state === "denied" && !reduced ? 0.75 + 0.25 * Math.sin(t * Math.PI * 2) : 1);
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

    eyeFront.color.copy(eye.color);
    if (eyeLayer.current) eyeLayer.current.visible = live.quality < 3;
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
  /** Armour that a model may replace. */
  const outer = (name: ShellPart) => {
    const model = shell[name];
    return model ? <primitive object={model} /> : part(geometry[name]);
  };
  const [eyeLeft, eyeRight] = [geometry.eyePath[0], geometry.eyePath[3]];
  const neckBack: [number, number, number] = [-NECK[0], -NECK[1], -NECK[2]];
  const hingeBack = (side: 1 | -1): [number, number, number] => [-HINGE[0] * side, -HINGE[1], -HINGE[2]];

  return (
    <group ref={root} name="robot">
      <group position={NECK}>
        <group name="head">
          <group position={neckBack}>
            <group name="helmet">{outer("helmet")}</group>
            <group name="jaw">{outer("jaw")}</group>
            <group name="face">
              {part(geometry.face)}
              {geometry.eye.map(({ geometry: g }) => (
                <mesh key="eye" geometry={g} material={eye} />
              ))}
              <group ref={eyeLayer} name="eyeFront">
                {geometry.eye.map(({ geometry: g }) => (
                  <mesh key="eye" geometry={g} material={eyeFront} renderOrder={5} />
                ))}
              </group>
              <mesh ref={scan} material={spark}>
                <sphereGeometry args={[0.0095, 24, 16]} />
              </mesh>
            </group>
            <group name="visor">{outer("visor")}</group>
            <Halo
              pose={pose}
              position={[0, (eyeLeft[1] + eyeRight[1]) / 2, Math.max(...geometry.eyePath.map((p) => p[2])) + 0.17]}
              size={[0.85, 0.4]}
              strength={eyeGlow}
            />
          </group>
        </group>
      </group>
      <group name="neck">{outer("neck")}</group>
      <group name="collar">{outer("collar")}</group>
      <group name="torso">
        {outer("torso")}
        {part(geometry.socket)}
      </group>
      <group name="back">{outer("back")}</group>
      <group name="doorLeft">
        <group name="hingeLeft">
          <group position={hingeBack(1)}>{outer("doorLeft")}</group>
        </group>
      </group>
      <group name="doorRight">
        <group name="hingeRight">
          <group position={hingeBack(-1)}>{outer("doorRight")}</group>
        </group>
      </group>
      <group name="shoulderLeft">{outer("shoulderLeft")}</group>
      <group name="shoulderRight">{outer("shoulderRight")}</group>
      <group name="armLeft">{outer("armLeft")}</group>
      <group name="armRight">{outer("armRight")}</group>
      <group name="core">
        <Core geometry={geometry} materials={materials} pose={pose} reduced={reduced} />
      </group>
    </group>
  );
}
