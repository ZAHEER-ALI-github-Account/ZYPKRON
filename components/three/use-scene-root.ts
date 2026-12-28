import { useFrame, useThree } from "@react-three/fiber";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import type { Group } from "three";
import { sceneOf, type SceneName } from "./scenes";
import { live, useStage } from "./stage-store";
import { useFree } from "./use-free";
import { warmUp } from "./warm-up";

/**
 * The root group of a scene. Its shaders are built beside the page before it is shown, so nothing freezes.
 * It is hidden soon after the camera has left. Then the scene is removed and its graphics memory is free.
 */
export function useSceneRoot(name: SceneName) {
  const root = useRef<Group>(null);
  const active = sceneOf(usePathname()) === name;
  const away = useRef(active ? 0 : 10);
  const shown = useRef(0);
  const get = useThree((s) => s.get);
  useFree(root);

  useEffect(() => {
    let gone = false;
    if (!root.current) return;
    void warmUp(get(), root.current, () => gone).then(() => {
      if (!gone) live.warm[name] = true;
    });
    return () => {
      gone = true;
      live.warm[name] = false;
    };
  }, [get, name]);

  useFrame((_, delta) => {
    away.current = active ? 0 : away.current + delta;
    if (root.current) root.current.visible = live.warm[name] && away.current < 1.2;
    if (!active || !live.warm[name]) shown.current = 0;
    else if (++shown.current === 3) useStage.setState({ ready: true });
  });
  return { root, active };
}
