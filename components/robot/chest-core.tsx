"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree, type RootState } from "@react-three/fiber";
import { use, useEffect, useEffectEvent, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";
import { ContextWatch } from "@/components/three/context-watch";
import { Core, type CorePose } from "@/components/three/core";
import { loadCore } from "@/components/three/load-geometry";
import { lightShaders } from "@/components/three/light-shaders";
import { createSteel } from "@/components/three/materials";
import { live } from "@/components/three/stage-store";
import { useFree } from "@/components/three/use-free";
import { useRecovery } from "@/components/three/use-recovery";
import { warmUp } from "@/components/three/warm-up";
import type { Moment } from "@/lib/sequence";
import { HEXAGON, HEX_CENTRE, hexNow, type RobotLight, type Tint } from "./renderer";

/** One 3D unit as a share of the robot picture's width. It makes the outer ring just fit the hexagon. */
const UNIT = 0.133;
/** How far the viewer stands from the hexagon, in 3D units. */
const EYE = 2.3;
/** How far behind the frame the core sits. */
const INSET = -0.47;

/** `screen` is the width of the robot canvas in CSS pixels. */
export type DrawCore = (light: RobotLight, screen: number, now: number) => void;

export interface ChestDrive {
  pose: Omit<CorePose, "light">;
  tint: Tint;
  moment: (ago?: number) => Moment | null;
}

/** Side of the square canvas around the opening, as a share of the picture's width. */
const BOX = 0.136;

/**
 * Moves the small canvas over the hexagon and points the 3D camera so that the plane of the hexagon frame lies exactly on the picture.
 * Everything behind that plane has real depth: when the robot turns, the viewer's eye moves, not the picture.
 */
function drawCore({ camera, gl, size, advance }: RootState, box: HTMLElement, screen: number, light: RobotLight, now: number) {
  const side = size.width;
  const picture = screen / light.view[2];
  const [hx, hy] = hexNow(light);
  // The canvas moves by whole pixels, so that it stays sharp. The camera takes the rest.
  const [cx, cy] = [(hx - light.view[0]) * picture, (light.view[1] + light.view[3] - hy) * picture];
  const [left, top] = [Math.round(cx - side / 2), Math.round(cy - side / 2)];
  box.style.transform = `translate(${left}px, ${top}px)`;
  const [x, y] = [cx - left, side - (cy - top)];
  const unit = UNIT * picture;
  const [ex, ey] = [-light.x * 0.42 + Math.sin(now * 0.45) * 0.05, -light.y * 0.3 + Math.cos(now * 0.37) * 0.03];
  const near = 0.3;
  const k = near / EYE;
  camera.position.set(ex, ey, EYE);
  camera.projectionMatrix.makePerspective((-x / unit - ex) * k, ((side - x) / unit - ex) * k, ((side - y) / unit - ey) * k, (-y / unit - ey) * k, near, 8);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  // Shadows change slowly here, so every second frame is enough.
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = gl.info.render.frame % 2 === 0;
  advance(now);
}

/** The lip of the opening and the dark space behind it, cut to the shape of the hexagon in the picture. */
function wellGeometry() {
  const outline = HEXAGON.map(([x, y]) => [(x - HEX_CENTRE[0]) / UNIT, (y - HEX_CENTRE[1]) / UNIT]);
  const levels = [[0.02, 1.02], [-0.05, 1.0], [-0.055, 1.035], [-0.12, 1.02], [-0.125, 1.3], [-0.9, 1.35], [-0.9, 0]];
  const strip = (list: number[][]) => {
    const position: number[] = [];
    const color: number[] = [];
    for (let l = 0; l < list.length - 1; l++) {
      const [[z0, s0], [z1, s1]] = [list[l], list[l + 1]];
      outline.forEach(([ax, ay], i) => {
        const [bx, by] = outline[(i + 1) % 6];
        const [a, b, c, d] = [[ax * s0, ay * s0, z0], [bx * s0, by * s0, z0], [bx * s1, by * s1, z1], [ax * s1, ay * s1, z1]];
        position.push(...a, ...c, ...b, ...a, ...d, ...c);
        // The space behind the lip stays dark, so no back wall shows from the side.
        color.push(...new Array(18).fill(l < 3 ? 1 : 0));
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(color, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(new Array((position.length / 3) * 2).fill(0), 2));
    g.computeVertexNormals();
    return g;
  };
  return { well: strip(levels), line: strip([[-0.05, 1.004], [-0.058, 1.0]]) };
}

function Scene({ drive, box, onCreated }: { drive: RefObject<ChestDrive>; box: RefObject<HTMLDivElement | null>; onCreated: (draw: DrawCore) => void }) {
  const pose = useRef<CorePose>({ open: 0, spread: 0, shell: 0, pulse: 1, light: new THREE.Color() });
  const get = useThree((s) => s.get);
  const created = useEffectEvent(onCreated);
  const geometry = use(loadCore());
  use(lightShaders(get().gl));
  const [materials] = useState(createSteel);
  const { well, line } = useMemo(() => wellGeometry(), []);
  const [lineLight] = useState(() => new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }));
  const [wall] = useState(() => new THREE.MeshStandardMaterial({ color: "#3b3f45", metalness: 1, roughness: 0.5, side: THREE.DoubleSide, vertexColors: true }));
  const [target] = useState(() => new THREE.Object3D());
  const whole = useRef<THREE.Group>(null);
  useFree(whole);

  useEffect(() => {
    let gone = false;
    // The first visit has to build the shaders. That happens in small parts, so nothing freezes.
    void warmUp(get(), get().scene, () => gone).then(() => {
      if (gone) return;
      created((light, screen, now) => {
        if (!box.current) return;
        Object.assign(pose.current, drive.current.pose);
        pose.current.light.setRGB(...drive.current.tint, THREE.SRGBColorSpace);
        drawCore(get(), box.current, screen, light, now);
      });
    });
    return () => {
      gone = true;
    };
  }, [box, drive, get]);

  useFrame(({ scene }) => {
    const { light, open } = pose.current;
    (scene.getObjectByName("core-light") as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.copy(light);
    (scene.getObjectByName("lip") as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>).material.color.copy(light).multiplyScalar(0.3 + open * 0.9);
  });

  return (
    <group ref={whole}>
      <Environment resolution={256} frames={1} environmentIntensity={2.1}>
        <color attach="background" args={["#040506"]} />
        <Lightformer form="rect" intensity={3} position={[0, 4, 3]} rotation-x={Math.PI / 2.6} scale={[5, 1.6, 1]} />
        <Lightformer form="rect" intensity={2.4} position={[-4, 0.5, 2.5]} rotation-y={Math.PI / 2.6} scale={[0.8, 5, 1]} />
        <Lightformer form="rect" intensity={1.4} position={[4, -0.5, 3]} rotation-y={-Math.PI / 2.6} scale={[0.5, 5, 1]} />
        <Lightformer form="rect" color="#ff8a3a" intensity={1.2} position={[2.5, -3, 1.5]} rotation-x={-Math.PI / 2.4} scale={[2, 0.6, 1]} />
      </Environment>
      <primitive object={target} position={[0, 0, INSET]} />
      <spotLight
        target={target}
        position={[-1.1, 1.7, 2.6]}
        angle={0.34}
        penumbra={1}
        intensity={48}
        color="#fff6ec"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.008}
        shadow-radius={6}
        shadow-camera-near={1}
        shadow-camera-far={6}
      />
      <mesh geometry={well} material={wall} castShadow receiveShadow />
      <mesh name="lip" geometry={line} material={lineLight} />
      <group position-z={INSET}>
        {geometry.socket.map((p) => (
          <mesh key={p.material} geometry={p.geometry} material={materials[p.material]} receiveShadow />
        ))}
        <Core geometry={geometry} materials={materials} pose={pose} reduced={false} spark={0.013} haze={0.3} moment={(ago) => drive.current.moment(ago)} />
      </group>
    </group>
  );
}

/** The 3D core behind the robot picture. It only draws when `drawCore` tells it to, right after the robot. */
export default function ChestCore({ drive, onCreated, onLost, onBreak, size }: {
  drive: RefObject<ChestDrive>;
  /** Gives the page the function that draws one frame, right after the robot. */
  onCreated: (draw: DrawCore) => void;
  /** Runs when the browser took the 3D away. `onCreated` runs again when it is back. */
  onLost: () => void;
  /** Runs when it cannot come back. */
  onBreak: () => void;
  /** Largest width of the robot picture in CSS pixels. */
  size: number;
}) {
  useEffect(() => {
    // The soft light sprites stand in for the full glow effect here.
    live.quality = 2;
  }, []);
  const { life, down, lost } = useRecovery(onBreak);
  const box = useRef<HTMLDivElement>(null);
  const side = Math.ceil(size * BOX);
  return (
    <div ref={box} aria-hidden="true" style={{ position: "absolute", left: 0, top: 0, width: side, height: side }}>
      {!down && (
        <Canvas
          key={life}
          frameloop="never"
          dpr={[1, 1.5]}
          shadows="percentage"
          gl={{ antialias: true, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}
          camera={{ manual: true, position: [0, 0, EYE] }}
        >
          <ContextWatch
            onLost={() => {
              onLost();
              lost();
            }}
          />
          <Scene drive={drive} box={box} onCreated={onCreated} />
        </Canvas>
      )}
    </div>
  );
}
