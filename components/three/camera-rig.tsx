"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import * as THREE from "three";
import { PLACE, sceneOf } from "./scenes";
import { currentMoment, live, studio } from "./stage-store";

interface Shot {
  position: [number, number, number];
  target: [number, number, number];
  /** Moves the picture to the right (+) or left (-), as a share of the canvas width. */
  shift: number;
  fov: number;
}

const WIDE: Record<string, Shot> = {
  "/": { position: [1.5, 0.02, 5.1], target: [0, -0.62, 0], shift: 0.24, fov: 27 },
  "/app": { position: [-1.15, 0.1, 5.9], target: [0, -0.7, 0], shift: 0.31, fov: 28 },
  "/visualize": { position: [0.2, 0.25, 7.9], target: [0, 0.02, 0], shift: -0.285, fov: 28 },
  "/lab": { position: [0, 1.1, 9.8], target: [0, -0.02, 0.4], shift: -0.285, fov: 28 },
  "/about": { position: [2.6, 0.3, 7.2], target: [0, -0.9, 0], shift: 0.22, fov: 30 },
};
/** The four Home scroll chapters after the opening view. */
const CHAPTERS: Shot[] = [
  WIDE["/"],
  { position: [0.9, -1.15, 4.3], target: [0, -1.36, 0.1], shift: 0.25, fov: 27 },
  { position: [-0.5, -1.32, 3.6], target: [0, -1.48, 0.3], shift: 0.26, fov: 27 },
  { position: [0.5, -1.6, 3.4], target: [0, -1.48, 0.3], shift: 0.26, fov: 27 },
  { position: [-1.7, 0.05, 5], target: [0, -0.62, 0], shift: 0.24, fov: 27 },
];

/** How it works: the opening view, then one view for each of the six parts. */
const PARTS: Shot[] = [
  WIDE["/about"],
  { position: [1.5, 0.75, 4.4], target: [0, 0.42, 0.35], shift: 0.22, fov: 30 },
  { position: [-1.7, 0.1, 4.2], target: [0, -0.42, 0], shift: 0.22, fov: 30 },
  { position: [0.95, -1.1, 4.1], target: [0, -1.42, 0.6], shift: 0.22, fov: 30 },
  { position: [-0.5, -1.35, 3.7], target: [0, -1.48, 0.8], shift: 0.22, fov: 30 },
  { position: [1.5, -0.9, 5.2], target: [0, -1.35, 0.5], shift: 0.23, fov: 30 },
  { position: [1.1, -0.3, 4.3], target: [0, -0.62, 0], shift: 0.23, fov: 30 },
];
/** Close to the chest while the rounds run. */
const CORE_SHOT: Shot = { position: [-0.45, -1.25, 4], target: [0, -1.42, 0.2], shift: 0.3, fov: 28 };
/** A step back while letters fly in front of the form, so the open doors stay clear of it. */
const LETTER_SHOT: Shot = { position: [-0.9, 0.05, 7.1], target: [0, -0.8, 0], shift: 0.3, fov: 28 };
const WIDE_BEATS = new Set(["lift", "emerge", "lock", "probe", "seal", "slam", "hold"]);

const mix = (a: Shot, b: Shot, t: number): Shot => {
  const vec = (x: [number, number, number], y: [number, number, number]) =>
    x.map((v, i) => v + (y[i] - v) * t) as [number, number, number];
  return {
    position: vec(a.position, b.position),
    target: vec(a.target, b.target),
    shift: a.shift + (b.shift - a.shift) * t,
    fov: a.fov + (b.fov - a.fov) * t,
  };
};

export function CameraRig({ reduced }: { reduced: boolean }) {
  const pathname = usePathname();
  const size = useThree((s) => s.size);
  const state = useRef<{ position: THREE.Vector3; target: THREE.Vector3; shift: number; fov: number } | null>(null);

  useFrame(({ camera }, rawDelta) => {
    const cam = camera as THREE.PerspectiveCamera;
    const dt = Math.min(rawDelta, 0.05);
    let shot = WIDE[pathname] ?? WIDE["/"];
    if (pathname === "/") {
      const i = Math.min(Math.floor(live.chapter), CHAPTERS.length - 2);
      shot = mix(CHAPTERS[i], CHAPTERS[i + 1], THREE.MathUtils.smootherstep(live.chapter - i, 0.1, 0.9));
    }
    if (pathname === "/about") {
      const i = Math.min(Math.floor(live.part + 1), PARTS.length - 2);
      shot = mix(PARTS[i], PARTS[i + 1], THREE.MathUtils.smootherstep(live.part + 1 - i, 0.1, 0.9));
    }
    const moment = pathname === "/app" ? currentMoment() : null;
    if (moment && !WIDE_BEATS.has(moment.beat.kind)) shot = CORE_SHOT;
    if (moment?.beat.kind === "emerge" || moment?.beat.kind === "lift") shot = LETTER_SHOT;
    // A phone or tablet shows the robot in its own area above the text, so nothing is shifted.
    const stacked = window.innerWidth < 1024;
    let zoom = stacked ? (sceneOf(pathname) === "robot" ? 0.94 : 0.76) : 1;
    if (stacked && size.width / size.height < 1) zoom *= 1 / Math.min(1, size.width / size.height + 0.12);
    const goal = {
      position: new THREE.Vector3(...shot.target).lerp(new THREE.Vector3(...shot.position), zoom),
      target: new THREE.Vector3(...shot.target),
      shift: stacked ? 0 : shot.shift,
      fov: shot.fov,
    };
    if (studio.view) {
      goal.position.set(...studio.view.position);
      goal.target.set(...studio.view.target);
      goal.shift = 0;
      goal.fov = studio.view.fov ?? 27;
      state.current = null;
    } else {
      const place = new THREE.Vector3(...PLACE[sceneOf(pathname)]);
      goal.position.add(place);
      goal.target.add(place);
    }
    const s = (state.current ??= goal);
    const k = reduced ? 1 : 1 - Math.exp(-3.4 * dt);
    s.position.lerp(goal.position, k);
    s.target.lerp(goal.target, k);
    s.shift += (goal.shift - s.shift) * k;
    s.fov += (goal.fov - s.fov) * k;

    cam.position.copy(s.position);
    cam.lookAt(s.target);
    // The armour locks with a short, small shake.
    if (moment?.beat.kind === "lock" || moment?.beat.kind === "hold") {
      const age = moment.beat.kind === "lock" ? moment.k * moment.beat.duration - 0.3 : moment.k * moment.beat.duration;
      if (age > 0) cam.position.y += 0.03 * Math.exp(-9 * age) * Math.sin(age * 42);
    }
    cam.fov = s.fov;
    cam.setViewOffset(size.width, size.height, -s.shift * size.width, 0, size.width, size.height);
    cam.updateProjectionMatrix();
  });
  return null;
}
