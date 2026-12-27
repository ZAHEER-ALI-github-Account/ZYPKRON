"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, type RefObject } from "react";
import * as THREE from "three";
import type { CorePose } from "./core";
import { live } from "./stage-store";

/** A soft light around a glowing part. It stands in for the full glow effect on weaker graphics chips. */
export function Halo({ pose, position, size, strength }: {
  pose: RefObject<CorePose>;
  position: [number, number, number];
  size: [number, number];
  /** Brightness for the current pose. */
  strength: (pose: CorePose) => number;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { color: { value: new THREE.Color() } },
        transparent: true,
        depthWrite: false,
        // Adds light only. The canvas is see-through, so its own alpha must not change.
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.ZeroFactor,
        blendDstAlpha: THREE.OneFactor,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        // The noise hides the bands that a smooth dark fade would show.
        fragmentShader: /* glsl */ `
          uniform vec3 color;
          varying vec2 vUv;
          void main() {
            float d = min(1.0, length(vUv - 0.5) * 2.0);
            float a = pow(1.0 - d, 2.6);
            float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) / 255.0;
            gl_FragColor = vec4(color * a + n * step(0.004, a), 1.0);
          }`,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    if (!mesh.current) return;
    const power = strength(pose.current) * pose.current.pulse;
    mesh.current.visible = live.quality < 3 && power > 0.004;
    material.uniforms.color.value.copy(pose.current.light).multiplyScalar(power);
  });

  return (
    <mesh ref={mesh} material={material} position={position} renderOrder={4}>
      <planeGeometry args={size} />
    </mesh>
  );
}
