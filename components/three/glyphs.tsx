"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { currentMoment, live } from "./stage-store";

const GRID = 8;
const CELL = 128;
const COUNT = 48;
/** Each character is a small stack of layers, which gives it real thickness when it turns. */
const LAYERS = 4;

const VISOR = new THREE.Vector3(0, -0.07, 0.42);
const CORE = new THREE.Vector3(0, -1.5, 0.45);

function glyphMaterial(map: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, color: { value: new THREE.Color() } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 cell;
      varying vec2 vUv;
      varying float vShade;
      void main() {
        vUv = (uv + vec2(cell.x, ${GRID - 1}.0 - cell.y)) / ${GRID}.0;
        vShade = cell.z;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform vec3 color;
      varying vec2 vUv;
      varying float vShade;
      void main() {
        float a = texture2D(map, vUv).a;
        if (a < 0.03) discard;
        gl_FragColor = vec4(color * vShade, a);
        #include <colorspace_fragment>
      }`,
  });
}

function drawAtlas(texture: THREE.CanvasTexture, words: string[], font: string) {
  const canvas = texture.image as HTMLCanvasElement;
  const g = canvas.getContext("2d")!;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = font;
  words.forEach((w, i) => g.fillText(w, (i % GRID) * CELL + CELL / 2, Math.floor(i / GRID) * CELL + CELL / 2, CELL * 0.92));
  texture.needsUpdate = true;
}

function useGlyphs() {
  const kit = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = GRID * CELL;
    const texture = new THREE.CanvasTexture(canvas);
    texture.anisotropy = 8;
    const plane = new THREE.PlaneGeometry(1, 1);
    const cells = new Float32Array(COUNT * LAYERS * 3);
    for (let i = 0; i < COUNT * LAYERS; i++) {
      const glyph = Math.floor(i / LAYERS);
      const layer = i % LAYERS;
      cells.set([glyph % GRID, Math.floor(glyph / GRID), layer === LAYERS - 1 ? 1 : 0.32], i * 3);
    }
    plane.setAttribute("cell", new THREE.InstancedBufferAttribute(cells, 3));
    return { texture, plane, material: glyphMaterial(texture) };
  }, []);
  useEffect(
    () => () => {
      kit.texture.dispose();
      kit.plane.dispose();
      kit.material.dispose();
    },
    [kit],
  );
  return kit;
}

const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
/** A steady pseudo-random number for each character. For looks only. */
const noise = (i: number, salt: number) => {
  const x = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Working values, kept to avoid new objects every frame. */
const w = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), ray: new THREE.Raycaster(), n: new THREE.Vector2(), plane: new THREE.Plane(), m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), s: new THREE.Vector3(), dir: new THREE.Vector3() };

/** The message leaving the text box, and its real first bytes entering the core. Decrypting runs it backwards. */
export function Glyphs() {
  const letters = useGlyphs();
  const bytes = useGlyphs();
  const letterMesh = useRef<THREE.InstancedMesh>(null);
  const byteMesh = useRef<THREE.InstancedMesh>(null);
  const shown = useRef<unknown>(null);
  const counts = useRef({ letters: 0, bytes: 0 });
  const box = useRef<DOMRect | null>(null);

  useFrame(({ camera, gl, clock }) => {
    const [L, B] = [letterMesh.current, byteMesh.current];
    if (!L || !B) return;
    const sequence = live.sequence;
    const moment = currentMoment();
    const stage = gl.domElement.closest<HTMLElement>(".stage");
    const kind = moment?.beat.kind;
    const reading = kind === "lift";
    const writing = kind === "emerge";
    // Letters travel over the form, so the canvas comes to the front while they do.
    stage?.toggleAttribute("data-front", reading || (writing && moment!.k > 0.3));

    if (sequence && shown.current !== sequence.data) {
      shown.current = sequence.data;
      box.current = null;
      const { trace } = sequence.data;
      const hex = trace ? Array.from(trace.direction === "encrypt" ? trace.start : trace.steps[trace.steps.length - 1].bytes, (b) => b.toString(16).padStart(2, "0")) : [];
      const thin = live.quality < 2 ? 2 : 1;
      counts.current = { letters: Math.ceil(sequence.letters.length / thin), bytes: Math.ceil(hex.length / thin) };
      const family = getComputedStyle(document.body);
      drawAtlas(letters.texture, sequence.letters, `600 92px ${family.fontFamily}`);
      drawAtlas(bytes.texture, hex, `600 76px ${family.getPropertyValue("--font-jetbrains") || "monospace"}`);
    }
    if (!sequence) shown.current = null;

    const colour = sequence?.data.mode === "decrypt" ? "#5cc8ff" : "#ff8a3d";
    letters.material.uniforms.color.value.set(reading || writing ? "#ece8e1" : colour).multiplyScalar(1.15);
    bytes.material.uniforms.color.value.set(colour).multiplyScalar(1.7);

    const place = (mesh: THREE.InstancedMesh, i: number, position: THREE.Vector3 | null, size: number, spin: number) => {
      if (position) {
        w.q.copy(camera.quaternion).multiply(new THREE.Quaternion().setFromEuler(w.e.set(Math.sin(spin) * 0.5, spin, 0)));
        w.dir.set(0, 0, 1).applyQuaternion(w.q);
      }
      for (let layer = 0; layer < LAYERS; layer++) {
        if (!position) mesh.setMatrixAt(i * LAYERS + layer, hidden);
        else {
          w.c.copy(position).addScaledVector(w.dir, (layer - LAYERS + 1) * size * 0.045);
          mesh.setMatrixAt(i * LAYERS + layer, w.m.compose(w.c, w.q, w.s.setScalar(size)));
        }
      }
    };

    L.visible = reading || writing;
    if (L.visible) {
      if (!box.current) {
        const source = document.querySelector(reading ? "[data-glyph-source]" : "[data-glyph-target]");
        box.current = source?.getBoundingClientRect() ?? null;
      }
      const view = gl.domElement.getBoundingClientRect();
      const r = box.current;
      // On a phone the text box is below the canvas, so letters enter over the canvas edge.
      const clamp = (x: number) => Math.min(1.08, Math.max(-1.08, x));
      w.plane.setFromNormalAndCoplanarPoint(camera.getWorldDirection(w.dir).negate(), w.a.set(0, -0.5, 0.75));
      const n = counts.current.letters;
      for (let i = 0; i < COUNT; i++) {
        if (i >= n || !r) {
          place(L, i, null, 0, 0);
          continue;
        }
        const perRow = Math.max(12, Math.min(24, Math.round(r.width / 26)));
        const x = r.left + 24 + ((i % perRow) + 0.5) * Math.min(26, (r.width - 48) / perRow);
        const y = r.top + 26 + Math.floor(i / perRow) * 30;
        w.n.set(clamp(((x - view.left) / view.width) * 2 - 1), clamp(1 - ((y - view.top) / view.height) * 2));
        w.ray.setFromCamera(w.n, camera);
        const start = w.ray.ray.intersectPlane(w.plane, w.a);
        const own = (moment!.k - (i / n) * 0.5) / 0.5;
        const t = reading ? smooth(own) : 1 - smooth(own);
        if (!start || t >= 1 || (writing && own >= 1)) {
          place(L, i, null, 0, 0);
          continue;
        }
        // A curve that first rises off the page, then dives into the visor.
        w.b.copy(start).lerp(VISOR, 0.45);
        w.b.y += 0.35 + noise(i, 1) * 0.5;
        w.b.z += 0.3 + noise(i, 2) * 0.5;
        const u = 1 - t;
        const p = start.multiplyScalar(u * u).addScaledVector(w.b, 2 * u * t).addScaledVector(VISOR, t * t);
        place(L, i, p, (0.1 - 0.07 * t) * (writing ? Math.min(1, (1 - own) * 4) : 1), t * (4 + noise(i, 3) * 4) * (i % 2 ? 1 : -1));
      }
      L.instanceMatrix.needsUpdate = true;
    }

    // Bytes swirl between the visor and the core around the moment the chest opens or closes.
    const first = moment?.beat.kind === "open" && sequence?.data.mode === "encrypt";
    B.visible = first || (writing && moment!.k < 0.6);
    if (B.visible) {
      const k = first ? moment!.k : moment!.k / 0.6;
      const n = counts.current.bytes;
      for (let i = 0; i < COUNT; i++) {
        const own = (k - (i / Math.max(n, 1)) * 0.45) / 0.55;
        if (i >= n || own <= 0 || own >= 1) {
          place(B, i, null, 0, 0);
          continue;
        }
        const t = first ? smooth(own) : 1 - smooth(own);
        const a = i * 2.4 + t * 5 + clock.elapsedTime;
        const r = 0.34 * Math.sin(Math.PI * t);
        w.a.copy(VISOR).lerp(CORE, t);
        w.a.x += Math.cos(a) * r;
        w.a.z += 0.35 * Math.sin(Math.PI * t) + Math.sin(a) * r * 0.35;
        place(B, i, w.a, 0.085 * Math.sin(Math.PI * Math.min(1, own * 1.1)) + 0.012, Math.sin(a) * 0.5);
      }
      B.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <instancedMesh ref={letterMesh} args={[letters.plane, letters.material, COUNT * LAYERS]} frustumCulled={false} visible={false} renderOrder={5} />
      <instancedMesh ref={byteMesh} args={[bytes.plane, bytes.material, COUNT * LAYERS]} frustumCulled={false} visible={false} renderOrder={5} />
    </>
  );
}
