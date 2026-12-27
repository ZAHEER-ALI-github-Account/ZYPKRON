"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import * as THREE from "three";
import { PLACE, sceneOf, type SceneName } from "./scenes";
import { studio } from "./stage-store";

interface Shot {
  position: [number, number, number];
  target: [number, number, number];
  /** Moves the picture to the right (+) or left (-), as a share of the canvas width. */
  shift: number;
  fov: number;
}

const SHOT: Record<SceneName, Shot> = {
  graph: { position: [0.2, 0.25, 7.9], target: [0, 0.02, 0], shift: -0.285, fov: 28 },
  lab: { position: [0, 1.1, 9.8], target: [0, -0.02, 0.4], shift: -0.285, fov: 28 },
};

export function CameraRig({ reduced }: { reduced: boolean }) {
  const pathname = usePathname();
  const size = useThree((s) => s.size);
  const state = useRef<{ position: THREE.Vector3; target: THREE.Vector3; shift: number; fov: number } | null>(null);

  useFrame(({ camera }, rawDelta) => {
    const cam = camera as THREE.PerspectiveCamera;
    const dt = Math.min(rawDelta, 0.05);
    const scene = sceneOf(pathname);
    const shot = SHOT[scene];
    // A phone or tablet shows the scene in its own area above the text, so nothing is shifted.
    const stacked = window.innerWidth < 1024;
    let zoom = stacked ? 0.76 : 1;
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
      const place = new THREE.Vector3(...PLACE[scene]);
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
    cam.fov = s.fov;
    cam.setViewOffset(size.width, size.height, -s.shift * size.width, 0, size.width, size.height);
    cam.updateProjectionMatrix();
  });
  return null;
}
