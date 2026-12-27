"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import * as THREE from "three";
import { live, studio } from "./stage-store";

interface Shot {
  position: [number, number, number];
  target: [number, number, number];
  /** Moves the picture to the right (+) or left (-), as a share of the canvas width. */
  shift: number;
  fov: number;
}

const WIDE: Record<string, Shot> = {
  "/": { position: [1.5, 0.02, 5.1], target: [0, -0.62, 0], shift: 0.24, fov: 27 },
  "/app": { position: [-1.15, 0.1, 5.7], target: [0, -0.7, 0], shift: 0.29, fov: 28 },
  "/visualize": { position: [0.5, -1.3, 3.8], target: [0, -1.46, 0], shift: -0.28, fov: 28 },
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
    // A phone or tablet shows the robot in its own area above the text, so nothing is shifted.
    const stacked = window.innerWidth < 1024;
    let zoom = stacked ? 0.94 : 1;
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
    }
    const s = (state.current ??= goal);
    const k = reduced ? 1 : 1 - Math.exp(-3.4 * dt);
    s.position.lerp(goal.position, k);
    s.target.lerp(goal.target, k);
    s.shift += (goal.shift - s.shift) * k;
    s.fov += (goal.fov - s.fov) * k;

    cam.position.copy(s.position);
    cam.lookAt(s.target);
    cam.fov = s.fov;
    cam.setViewOffset(size.width, size.height, -s.shift * size.width, 0, size.width, size.height);
    cam.updateProjectionMatrix();
  });
  return null;
}
