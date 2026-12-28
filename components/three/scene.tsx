"use client";

import { PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { usePathname } from "next/navigation";
import { lazy, Suspense, use, useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { CameraRig } from "./camera-rig";
import { GraphScene } from "./graph-scene";
import { LabScene } from "./lab-scene";
import { lightShaders } from "./light-shaders";
import { sceneOf } from "./scenes";
import { live, studio, useStage } from "./stage-store";
import { StudioLight } from "./studio-light";

const Effects = lazy(() => import("./effects"));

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
export default function Scene({ active, reduced, phone }: { active: boolean; reduced: boolean; phone: boolean }) {
  const scene = sceneOf(usePathname());
  // A scene is built on the first visit and then kept.
  const [visited, setVisited] = useState({ graph: false, lab: false });
  if (!visited[scene]) setVisited({ ...visited, [scene]: true });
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
      <Suspense>
        <Lit>
          <StudioLight shadows={quality > 1} fine={quality > 2} />
          <Suspense>{visited.graph && <GraphScene reduced={reduced} />}</Suspense>
          <Suspense>{visited.lab && <LabScene reduced={reduced} />}</Suspense>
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
