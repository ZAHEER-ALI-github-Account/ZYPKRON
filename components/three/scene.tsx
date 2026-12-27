"use client";

import { ContactShadows, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { usePathname } from "next/navigation";
import { Suspense, use, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { CameraRig } from "./camera-rig";
import { Glyphs } from "./glyphs";
import { GraphScene } from "./graph-scene";
import { LabScene } from "./lab-scene";
import { loadRobot } from "./load-geometry";
import { Robot } from "./robot";
import { sceneOf } from "./scenes";
import { loadShell } from "./shell-model";
import { live, studio, useStage } from "./stage-store";
import { StudioLight } from "./studio-light";

/** Tells the page that the robot is on screen, and saves half of the shadow work on weaker graphics chips. */
function FrameKeeper({ halfShadows }: { halfShadows: boolean }) {
  const frames = useRef(0);
  useFrame(({ gl }) => {
    if (frames.current++ === 2) useStage.setState({ ready: true });
    gl.shadowMap.autoUpdate = !halfShadows;
    gl.shadowMap.needsUpdate = halfShadows && frames.current % 2 === 0;
  });
  return null;
}

/** Graphics built into the processor cannot run the full glow effect at a smooth speed. */
function hasStrongGraphics(gl: THREE.WebGLRenderer) {
  const context = gl.getContext();
  const info = context.getExtension("WEBGL_debug_renderer_info");
  const name = String(context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER));
  return /nvidia|geforce|quadro|radeon (rx|pro)|apple m\d|\barc\b/i.test(name);
}

/** Quality drops in this order: effects, then shadows, then resolution. */
export default function Scene({ active, reduced, phone }: { active: boolean; reduced: boolean; phone: boolean }) {
  const geometry = use(loadRobot());
  const shell = use(loadShell());
  const scene = sceneOf(usePathname());
  // A scene is built on the first visit and then kept.
  const [visited, setVisited] = useState({ graph: false, lab: false });
  if (scene !== "robot" && !visited[scene]) setVisited({ ...visited, [scene]: true });
  const [quality, setQuality] = useState(2);
  const ready = useStage((s) => s.ready);
  const maxDpr = phone ? 1.25 : 1.75;
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);

  useEffect(() => {
    live.quality = quality;
  }, [quality]);

  useEffect(() => {
    if (!canvas) return;
    const lost = (e: Event) => {
      e.preventDefault();
      useStage.setState({ failed: true });
    };
    canvas.addEventListener("webglcontextlost", lost);
    return () => canvas.removeEventListener("webglcontextlost", lost);
  }, [canvas]);

  return (
    <Canvas
      aria-hidden="true"
      frameloop={active ? "always" : "never"}
      // The glow effect needs extra pixels to keep thin bright edges smooth.
      dpr={quality > 2 ? [1.5, maxDpr] : [1, quality > 0 ? Math.min(1.5, maxDpr) : 1.25]}
      shadows={quality > 1 ? "percentage" : false}
      gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
      camera={{ fov: 27, near: 0.5, far: 30, position: [1.5, 0, 5] }}
      onCreated={({ gl }) => {
        setCanvas(gl.domElement);
        if (!phone && hasStrongGraphics(gl)) setQuality(3);
      }}
    >
      {/* Loading is always uneven, so measuring starts with the first finished picture. */}
      {ready && (
        <PerformanceMonitor
          key={quality}
          iterations={6}
          bounds={() => [phone ? 28 : 48, 1000]}
          onDecline={() => !studio.view && setQuality((q) => Math.max(0, q - 1))}
        />
      )}
      <CameraRig reduced={reduced} />
      <StudioLight shadows={quality > 1} fine={quality > 2} />
      <Robot geometry={geometry} shell={shell} reduced={reduced} />
      <Glyphs />
      {visited.graph && <GraphScene geometry={geometry} reduced={reduced} />}
      <Suspense>{visited.lab && <LabScene reduced={reduced} />}</Suspense>
      <ContactShadows position={[0, -2.86, 0]} scale={6} blur={2.6} opacity={0.8} far={2.4} resolution={512} frames={1} />
      {quality > 2 && (
        <EffectComposer multisampling={4}>
          <Bloom mipmapBlur luminanceThreshold={0.9} luminanceSmoothing={0.2} intensity={0.6} radius={0.6} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
      <FrameKeeper halfShadows={quality === 2} />
    </Canvas>
  );
}
