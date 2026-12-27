import { useFrame } from "@react-three/fiber";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import type { Group } from "three";
import { sceneOf, type SceneName } from "./scenes";

/** The root group of a scene. It is hidden soon after the camera has left, so it costs nothing. */
export function useSceneRoot(name: SceneName) {
  const root = useRef<Group>(null);
  const active = sceneOf(usePathname()) === name;
  const away = useRef(active ? 0 : 10);
  useFrame((_, delta) => {
    away.current = active ? 0 : away.current + delta;
    if (root.current) root.current.visible = away.current < 1.2;
  });
  return { root, active };
}
