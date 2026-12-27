"use client";

import { ContactShadows, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { use, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { CameraRig } from "./camera-rig";
import { loadRobot } from "./load-robot";
import { Robot } from "./robot";
import { studio, useStage } from "./stage-store";
import { StudioLight } from "./studio-light";

/** Tells the page that the robot is on screen, after two finished frames. */
function FirstFrame() {
  const frames = useRef(0);
  useFrame(() => {
    if (frames.current++ === 2) useStage.getState().setReady();
  });
  return null;
}

/** Quality drops in this order: effects, then shadows, then resolution. */
export default function Scene({ active, reduced, phone }: { active: boolean; reduced: boolean; phone: boolean }) {
  const geometry = use(loadRobot());
  const [quality, setQuality] = useState(phone ? 2 : 3);
  const maxDpr = phone ? 1.25 : 1.75;
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvas) return;
    const lost = (e: Event) => {
      e.preventDefault();
      useStage.getState().setFailed();
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [canvas]);

  return (
    <Canvas
      aria-hidden="true"
      frameloop={active ? "always" : "never"}
      dpr={quality > 0 ? [1, maxDpr] : 1}
      shadows={quality > 1 ? "percentage" : false}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
      camera={{ fov: 27, near: 0.5, far: 30, position: [1.5, 0, 5] }}
      onCreated={({ gl }) => setCanvas(gl.domElement)}
    >
      <PerformanceMonitor
        bounds={() => [phone ? 28 : 45, 1000]}
        onDecline={() => !studio.view && setQuality((q) => Math.max(0, q - 1))}
      />
      <CameraRig reduced={reduced} />
      <StudioLight shadows={quality > 1} />
      <Robot geometry={geometry} reduced={reduced} />
      <ContactShadows position={[0, -2.86, 0]} scale={6} blur={2.6} opacity={0.8} far={2.4} resolution={512} frames={1} />
      {quality > 2 && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur luminanceThreshold={0.9} luminanceSmoothing={0.2} intensity={0.6} radius={0.6} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
      <FirstFrame />
    </Canvas>
  );
}
