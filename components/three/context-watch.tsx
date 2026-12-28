"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useEffectEvent } from "react";

/** Tells the page when the browser takes the WebGL context of this canvas away. */
export function ContextWatch({ onLost }: { onLost: () => void }) {
  const gl = useThree((s) => s.gl);
  const lost = useEffectEvent(onLost);
  useEffect(() => {
    const canvas = gl.domElement;
    const tell = () => lost();
    if (gl.getContext().isContextLost()) tell();
    canvas.addEventListener("webglcontextlost", tell);
    return () => canvas.removeEventListener("webglcontextlost", tell);
  }, [gl]);
  return null;
}
