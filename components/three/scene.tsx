"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { usePathname } from "next/navigation";
import { lazy, Suspense, use, useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { CameraRig } from "./camera-rig";
import { ContextWatch } from "./context-watch";
import { GraphScene } from "./graph-scene";
import { LabScene } from "./lab-scene";
import { lightShaders } from "./light-shaders";
import { sceneOf, type SceneName } from "./scenes";
import { live, studio, useStage } from "./stage-store";
import { StudioLight } from "./studio-light";

const Effects = lazy(() => import("./effects"));

/** A little longer than the 1.2 seconds that a scene stays visible after the page has changed. */
const TRAVEL = 1600;

/** Saves half of the shadow work on weaker graphics chips. */
function FrameKeeper({ halfShadows }: { halfShadows: boolean }) {
  const frames = useRef(0);
  useFrame(({ gl }) => {
    frames.current++;
    gl.shadowMap.autoUpdate = !halfShadows;
    gl.shadowMap.needsUpdate = halfShadows && frames.current % 2 === 0;
  });
  return null;
}

/** Everything inside waits until the lamps can be switched on without a freeze. */
function Lit({ children }: { children: ReactNode }) {
  use(lightShaders(useThree((s) => s.gl)));
  return children;
}

/** Graphics built into the processor cannot run the full glow effect at a smooth speed. */
function hasStrongGraphics(gl: THREE.WebGLRenderer) {
  const context = gl.getContext();
  const info = context.getExtension("WEBGL_debug_renderer_info");
  const name = String(context.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : context.RENDERER));
  return /nvidia|geforce|quadro|radeon (rx|pro)|apple m\d|\barc\b/i.test(name);
}

/** Quality drops in this order: effects, then shadows, then resolution. */
export default function Scene({ active, reduced, phone, onLost }: { active: boolean; reduced: boolean; phone: boolean; onLost: () => void }) {
  const scene = sceneOf(usePathname());
  // The scene that was left stays until the camera has travelled away from it. Then it is removed.
  const [shown, setShown] = useState<{ now: SceneName; before: SceneName | null }>({ now: scene, before: null });
  if (shown.now !== scene) setShown({ now: scene, before: shown.now });
  const has = (name: SceneName) => shown.now === name || shown.before === name;
  useEffect(() => {
    if (!shown.before) return;
    const timer = setTimeout(() => setShown((s) => ({ ...s, before: null })), TRAVEL);
    return () => clearTimeout(timer);
  }, [shown]);
  const [quality, setQuality] = useState(2);
  const ready = useStage((s) => s.ready);
  const maxDpr = phone ? 1.25 : 1.75;

  useEffect(() => {
    live.quality = quality;
  }, [quality]);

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
        if (!phone && hasStrongGraphics(gl)) setQuality(3);
      }}
    >
      <ContextWatch onLost={onLost} />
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
      <Suspense>
        <Lit>
          <StudioLight shadows={quality > 1} fine={quality > 2} />
          <Suspense>{has("graph") && <GraphScene reduced={reduced} />}</Suspense>
          <Suspense>{has("lab") && <LabScene reduced={reduced} />}</Suspense>
        </Lit>
      </Suspense>
      {quality > 2 && (
        <Suspense>
          <Effects />
        </Suspense>
      )}
      <FrameKeeper halfShadows={quality === 2} />
    </Canvas>
  );
}
