"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import * as THREE from "three";
import { PLACE, sceneOf } from "./scenes";

/** A photo studio built in code: soft boxes for reflections, a key light for shadows and a copper rim. */
export function StudioLight({ shadows, fine }: { shadows: boolean; fine: boolean }) {
  const rig = useRef<THREE.Group>(null);
  const pathname = usePathname();
  const [target] = useState(() => new THREE.Object3D());
  // One set of lamps moves with the camera, so no scene pays for the others.
  useFrame((_, delta) => {
    if (!rig.current) return;
    const scene = sceneOf(pathname);
    const [x, y, z] = PLACE[scene];
    const k = 1 - Math.exp(-6 * Math.min(delta, 0.05));
    rig.current.position.lerp(new THREE.Vector3(x, y + (scene === "robot" ? 0 : 0.4), z), k);
  });
  return (
    <>
      <Environment resolution={512} frames={1} environmentIntensity={1}>
        <color attach="background" args={["#030304"]} />
        {/* Large overhead soft box */}
        <Lightformer form="rect" intensity={2.6} position={[0, 5, 1.5]} rotation-x={Math.PI / 2} scale={[6, 3, 1]} />
        {/* Tall strips that draw the long highlights */}
        <Lightformer form="rect" intensity={5} position={[-4.4, 0.2, 2.4]} rotation-y={Math.PI / 2.6} scale={[0.9, 9, 1]} />
        <Lightformer form="rect" intensity={3} position={[4.8, -0.4, 2]} rotation-y={-Math.PI / 2.4} scale={[0.6, 8, 1]} />
        {/* Copper from behind */}
        <Lightformer form="rect" color="#ff9a55" intensity={4} position={[4, 1, -3.6]} rotation-y={-Math.PI * 0.78} scale={[1.6, 5, 1]} />
        <Lightformer form="rect" color="#ffb27a" intensity={1.6} position={[-4, 0.5, -3.6]} rotation-y={Math.PI * 0.78} scale={[0.8, 5, 1]} />
        {/* Low bounce, so the waist does not disappear */}
        <Lightformer form="rect" intensity={1.1} position={[-1.5, -4, 3.4]} rotation-x={-Math.PI / 3} scale={[5, 1.4, 1]} />
        {/* Cool soft box for the back */}
        <Lightformer form="rect" color="#dfe8f5" intensity={2.4} position={[-1.8, 2.6, -4.5]} rotation-x={-0.4} scale={[3.5, 1.2, 1]} />
        {/* Dim front fill */}
        <Lightformer form="rect" intensity={0.7} position={[0, 0.5, 6]} rotation-y={Math.PI} scale={[8, 5, 1]} />
      </Environment>
      <group ref={rig}>
        <primitive object={target} />
        <spotLight
          position={[-3.2, 4.2, 4.4]}
          target={target}
          angle={0.5}
          penumbra={0.9}
          intensity={125}
          color="#f4f3f0"
          castShadow={shadows}
          key={fine ? "fine" : "light"}
          shadow-mapSize={fine ? [2048, 2048] : [1024, 1024]}
          shadow-bias={-0.0003}
          shadow-normalBias={0.012}
          shadow-radius={5}
          shadow-camera-near={2}
          shadow-camera-far={12}
        />
        <spotLight target={target} position={[3.6, 1.6, -3.4]} angle={0.7} penumbra={1} intensity={60} color="#ff9450" />
        <spotLight target={target} position={[-3.8, 0.6, -3]} angle={0.7} penumbra={1} intensity={18} color="#dfe6f0" />
      </group>
    </>
  );
}
