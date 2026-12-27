"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { CIPHERS } from "@/lib/ciphers";
import { SPIRAL, type LabGeometry } from "./lab-geometry";
import { loadLab } from "./load-geometry";
import { createMaterials } from "./materials";
import { Part } from "./part";
import { PLACE } from "./scenes";
import { live, useStage } from "./stage-store";
import { useSceneRoot } from "./use-scene-root";

const RADIUS = 1.45;
const TAU = Math.PI * 2;
const { damp, lerp } = THREE.MathUtils;

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
/** Moves in clear steps with a rest between them. Returns the step count as a smooth number. */
const stepped = (t: number, move = 0.4) => Math.floor(t) + smooth((t % 1) / move);

/** Position on a line of points for t from 0 to 1. */
function along(points: readonly (readonly [number, number])[], t: number): [number, number] {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
  let left = t * lengths.reduce((a, b) => a + b, 0);
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i]) {
      const k = left / lengths[i];
      return [lerp(points[i][0], points[i + 1][0], k), lerp(points[i][1], points[i + 1][1], k)];
    }
    left -= lengths[i];
  }
  return [...points[points.length - 1]];
}
const ZIGZAG = [[-0.26, 0.13], [-0.13, -0.13], [0, 0.13], [0.13, -0.13], [0.26, 0.13]] as const;

/** Each cipher moves the way it works. `p` holds the moving parts and `t` is time in seconds. */
const MOTION: Record<string, (p: THREE.Object3D[], t: number) => void> = {
  caesar: (p, t) => {
    p[1].rotation.z = -stepped(t * 0.8) * (TAU / 26) * 3;
  },
  rot13: (p, t) => {
    p[1].rotation.z = -stepped(t * 0.6, 0.5) * Math.PI;
  },
  monoalphabetic: (p, t) => {
    const turn = Math.floor(t * 0.7);
    const k = smooth(((t * 0.7) % 1) / 0.6);
    // Neighbouring pins change places, a different pair each time.
    const order = [0, 1, 2, 3, 4];
    const swap = (n: number) => {
      const i = (n * 3) % 4;
      [order[i], order[i + 1]] = [order[i + 1], order[i]];
    };
    for (let n = 0; n < turn % 40; n++) swap(n);
    const before = [...order];
    swap(turn % 40);
    for (let pin = 0; pin < 5; pin++) {
      const [a, b] = [before.indexOf(pin), order.indexOf(pin)];
      p[pin + 1].position.set((lerp(a, b, k) - 2) * 0.1, 0, a === b ? 0 : Math.sin(k * Math.PI) * 0.06 * Math.sign(b - a));
    }
  },
  "monoalphabetic-keyword": (p, t) => {
    const k = (t * 0.45) % 2;
    p[1].rotation.z = -(k < 1 ? smooth(k * 2) : 1 - smooth((k - 1) * 2)) * (Math.PI / 2);
  },
  homophonic: (p, t) => {
    const pick = (Math.floor(t * 1.6) * 5) % 7;
    for (let i = 0; i < 7; i++) {
      const a = Math.PI / 2 - (i / 7) * TAU;
      const near = i === pick ? Math.sin(((t * 1.6) % 1) * Math.PI) : 0;
      p[i + 1].position.set(Math.cos(a) * 0.235, Math.sin(a) * 0.235, near * 0.06);
      p[i + 1].scale.setScalar(0.8 + near * 0.45);
    }
  },
  playfair: (p, t) => {
    const n = Math.floor(t * 0.7);
    const lift = Math.sin(smooth((t * 0.7) % 1) * Math.PI);
    const [r1, c1, r2, c2] = [n % 5, (n * 2) % 5, (n + 2) % 5, (n * 2 + 1 + (n % 3)) % 5];
    p.forEach((tile, i) => {
      const [r, c] = [Math.floor(i / 5), i % 5];
      const corner = (r === r1 && c === c1) || (r === r2 && c === c2);
      const answer = (r === r1 && c === c2) || (r === r2 && c === c1);
      tile.position.set((c - 2) * 0.092, (2 - r) * 0.092, corner ? lift * 0.09 : answer ? lift * 0.045 : 0);
    });
  },
  hill: (p, t) => {
    const a = -stepped(t * 0.6, 0.6) * (Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const own = Math.PI / 4 + (i / 4) * TAU + a;
      p[i + 1].position.set(Math.cos(own) * 0.125, Math.sin(own) * 0.125, 0);
    }
  },
  vigenere: (p, t) => {
    p.forEach((d, i) => (d.rotation.z = -stepped(t * 0.7 + i * 0.08) * (TAU / 26) * [11, 4, 12, 14, 13][i]));
  },
  vernam: (p, t) => {
    const k = 0.5 - 0.5 * Math.cos(t * 1.5);
    p[0].position.y = 0.02 + k * 0.055;
    p[1].position.y = -0.02 - k * 0.055;
  },
  vic: (p, t) => {
    for (let i = 0; i < 7; i++) p[i + 1].position.set((i - 3) * 0.085, Math.max(0, Math.sin(t * 2.6 - i * 0.62)) * 0.15 - 0.02, 0);
  },
  "rail-fence": (p, t) => {
    const [x, y] = along(ZIGZAG, (t * 0.32) % 1);
    p[1].position.set(x, y, 0.035);
  },
  route: (p, t) => {
    const [x, y] = along(SPIRAL, Math.min(1, ((t * 0.24) % 1) * 1.12));
    p[1].position.set(x, y, 0.035);
  },
};

function Module({ index, geometry, reduced }: { index: number; geometry: LabGeometry; reduced: boolean }) {
  const cipher = CIPHERS[index];
  const [materials] = useState(() => shared());
  const root = useRef<THREE.Group>(null);
  const parts = useRef<(THREE.Group | null)[]>([]);
  const covers = useRef<(THREE.Group | null)[]>([]);
  const state = useRef({ front: 0, time: 0 });

  useFrame(({ clock }, rawDelta) => {
    const g = root.current;
    if (!g) return;
    const dt = Math.min(rawDelta, 0.05);
    const s = state.current;
    const chosen = useStage.getState().cipher === cipher.id;
    s.front = reduced ? Number(chosen) : damp(s.front, Number(chosen), 4.2, dt);

    // Eleven modules keep turning slowly. The chosen one leaves its place and comes forward.
    const a = (index / 12) * TAU + (reduced ? 0 : clock.elapsedTime * 0.07);
    const k = smooth(s.front);
    g.position.set(
      lerp(Math.sin(a) * RADIUS, 0, k),
      lerp(0.42 + Math.cos(a) * -0.34, -0.22, k) + Math.sin(k * Math.PI) * 0.12,
      lerp(Math.cos(a) * RADIUS, 2.05, k),
    );
    g.rotation.set(lerp(-0.12, 0, k), lerp(Math.sin(a) * 0.75, live.pointer.x * 0.16, k), 0);
    g.scale.setScalar(lerp(0.76, 1.6, k));

    const open = smooth((s.front - 0.45) / 0.5);
    covers.current.forEach((c, i) => {
      if (!c) return;
      const side = i ? -1 : 1;
      c.position.set(side * open * 0.24, 0, 0.055 + Math.sin(open * Math.PI) * 0.03 - open * 0.09);
      c.scale.x = 1 - open * 0.55;
      c.visible = open < 0.97;
    });
    if (open > 0.02 && !reduced) s.time += dt;
    const moving = parts.current.filter((x) => x !== null);
    if (open > 0.02 || s.time === 0) MOTION[cipher.id](moving, s.time);
    if (s.time === 0) s.time = 0.001;
  });

  return (
    <group ref={root} name={`module-${cipher.id}`} userData={{ cipher: cipher.id }}>
      <Part part={geometry.rim} materials={materials} />
      <mesh geometry={geometry.labels[index]} material={materials.bone} position={[0, -0.425, 0.0685]} />
      {[0, 1].map((i) => (
        <group key={i} ref={(el) => void (covers.current[i] = el)} rotation-z={i ? Math.PI : 0}>
          <Part part={geometry.shutter} materials={materials} />
        </group>
      ))}
      {geometry.mechanisms[cipher.id].map((m, i) => (
        <group key={i} ref={(el) => void (parts.current[i] = el)}>
          <Part part={m} materials={materials} />
        </group>
      ))}
    </group>
  );
}

let materialsCache: ReturnType<typeof createMaterials> | undefined;
/** All modules share one set of materials. */
function shared() {
  if (!materialsCache) {
    materialsCache = createMaterials();
    materialsCache.glow.color.set("#ff6a1a").multiplyScalar(1.5);
  }
  return materialsCache;
}

export function LabScene({ reduced }: { reduced: boolean }) {
  const geometry = use(loadLab());
  const { root, active } = useSceneRoot("lab");
  const { camera, gl } = useThree();
  const ray = useMemo(() => new THREE.Raycaster(), []);

  // Modules can be clicked where nothing else is in the way. The list does the same for the keyboard.
  useEffect(() => {
    if (!active) return;
    const click = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest("[data-lab-view]")) return;
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
      let hit: THREE.Object3D | null = root.current ? (ray.intersectObject(root.current, true)[0]?.object ?? null) : null;
      while (hit && !hit.userData.cipher) hit = hit.parent;
      if (hit) useStage.setState({ cipher: hit.userData.cipher });
    };
    addEventListener("click", click);
    return () => removeEventListener("click", click);
  }, [active, camera, gl, ray, root]);

  return (
    <group position={PLACE.lab}>
      <group ref={root} visible={active}>
        {CIPHERS.map((c, i) => (
          <Module key={c.id} index={i} geometry={geometry} reduced={reduced} />
        ))}
      </group>
    </group>
  );
}
