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
  /** The width that must fit, in 3D units. */
  room: number;
  fov: number;
}

/** On wide screens the 3D scene has this share of the window, on the left. The page styles use the same number. */
const SLOT = 0.54;

const SHOT: Record<SceneName, Shot> = {
  graph: { position: [0.15, 0.3, 6.9], target: [0, 0.12, 0], room: 3.1, fov: 28 },
  lab: { position: [0, 2.5, 8.7], target: [0, 0.05, 0.4], room: 3.9, fov: 28 },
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
    const distance = shot.position[2] - shot.target[2];
    const tall = 2 * distance * Math.tan((shot.fov * Math.PI) / 360);
    const wide = (tall * size.width * (stacked ? 1 : SLOT)) / Math.max(1, size.height);
    // Everything stays inside the free space, however narrow it is.
    const zoom = Math.max(stacked ? 0.94 : 1, shot.room / wide);
    const goal = {
      position: new THREE.Vector3(...shot.target).lerp(new THREE.Vector3(...shot.position), zoom),
      target: new THREE.Vector3(...shot.target),
      shift: stacked ? 0 : (SLOT - 1) / 2,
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
