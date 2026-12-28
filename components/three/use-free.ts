import { useEffect, useInsertionEffect, useRef, type RefObject } from "react";
import * as THREE from "three";

/** Gives the graphics memory of a scene back. The models stay in normal memory, so a later visit uploads them again. */
function free(root: THREE.Object3D) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    for (const material of [mesh.material].flat()) {
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
      material.dispose();
    }
  });
}

/**
 * Frees everything below `root` when the component is really removed.
 * React's Strict Mode also runs normal cleanups once while the component stays, and that would throw away things still in use.
 * Cleanups of insertion effects only run at the end.
 */
export function useFree(root: RefObject<THREE.Object3D | null>) {
  const kept = useRef<THREE.Object3D | null>(null);
  useEffect(() => {
    kept.current = root.current;
  }, [root]);
  useInsertionEffect(
    () => () => {
      if (kept.current) free(kept.current);
    },
    [],
  );
}
