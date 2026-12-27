/** The GraphLock Core: the bowl, four rings, six nodes and the AES shell. It faces +z and is centred on the origin. */
import * as THREE from "three";
import { Assembly, lathe, lettering, plate, ring, strip, type Point } from "./geometry";

export type MaterialName = "armour" | "satin" | "dark" | "copper" | "rubber" | "glow" | "glass" | "bone";
export type PartGeometry = { material: MaterialName; geometry: THREE.BufferGeometry }[];

const rad = THREE.MathUtils.degToRad;
const euler = (x: number, y: number, z: number) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z));

/** The bowl that holds the core. */
function socket(): PartGeometry {
  const a = new Assembly<MaterialName>();
  const facing = euler(Math.PI / 2, 0, 0);
  a.add(
    "dark",
    lathe([[0, -0.2], [0.2, -0.2], [0.3, -0.17], [0.41, -0.08], [0.45, 0.06], [0.45, 0.3]], 128).applyMatrix4(facing),
  );
  a.add("satin", ring(0.425, 0.03, 0.04).translate(0, 0, 0.05));
  for (let i = 0; i < 36; i++) {
    const t = (i / 36) * Math.PI * 2;
    a.add(
      i % 6 ? "satin" : "copper",
      new THREE.BoxGeometry(0.075, 0.008, 0.012)
        .rotateY(-0.75)
        .translate(0.33, 0, -0.12)
        .rotateZ(t),
    );
  }
  return a.build();
}

export const RING_RADII = [0.375, 0.32, 0.265, 0.21] as const;

/** One of the four round rings: a machined band with teeth, notches and a light line. */
function coreRing(index: number): PartGeometry {
  const a = new Assembly<MaterialName>();
  const r = RING_RADII[index];
  a.add(index % 2 ? "copper" : "satin", ring(r, 0.03, 0.05));
  a.add(index % 2 ? "satin" : "copper", ring(r, 0.012, 0.058, 0.002));
  const teeth = 48 - index * 6;
  for (let i = 0; i < teeth; i++) {
    if (i % 8 === 0) continue;
    a.add(
      "dark",
      new THREE.BoxGeometry(0.009, 0.007, 0.032).translate(r + 0.0165, 0, 0).rotateZ((i / teeth) * Math.PI * 2),
    );
  }
  for (let i = 0; i < 4; i++) {
    a.add("glow", new THREE.TorusGeometry(r, 0.0032, 8, 40, 0.5).rotateZ((i / 4) * Math.PI * 2).translate(0, 0, 0.0295));
  }
  return a.build();
}

/** A node: a bevelled hexagonal cell with its letter on the front. */
function coreNode(letter: string): { body: PartGeometry; mark: THREE.BufferGeometry } {
  const a = new Assembly<MaterialName>();
  const facing = euler(Math.PI / 2, 0, 0);
  const hex = (points: Point[]) => lathe(points, 6, 0.3).applyMatrix4(facing);
  a.add("satin", hex([[0, -0.03], [0.036, -0.03], [0.044, -0.022], [0.044, 0.016], [0.037, 0.026], [0.033, 0.026], [0.031, 0.02], [0, 0.02]]));
  a.add("copper", hex([[0.0445, -0.006], [0.048, -0.004], [0.048, 0.004], [0.0445, 0.006]]));
  return { body: a.build(), mark: lettering(letter, 0.032, 0.9, 0.004).translate(0, 0, 0.0205) };
}

/** One of six petals that close over the core as the AES shell. The other five are turned copies. */
function shellPetal(): PartGeometry {
  const R = 0.4;
  const dome = (u: number, v: number, out: THREE.Vector3) => out.set(u, v, 0.13 + 0.19 * (1 - (u * u + v * v) / (R * R)));
  const at = (r: number, d: number): Point => [r * Math.cos(rad(d)), r * Math.sin(rad(d))];
  const arc = (r: number, from: number, to: number, n: number) =>
    Array.from({ length: n + 1 }, (_, i) => at(r, from + ((to - from) * i) / n));
  return new Assembly<MaterialName>()
    .add("armour", plate(dome, [...arc(0.395, -28.5, 28.5, 10), at(0.085, 24), at(0.085, -24)], { depth: 0.024, bevel: 0.007, round: 0.012, closed: true }))
    .add("satin", plate(dome, [...arc(0.33, -19, 19, 6), at(0.17, 14), at(0.17, -14)], { depth: 0.012, bevel: 0.004, lift: 0.022, round: 0.012 }))
    .add("copper", plate(dome, strip(arc(0.363, -23, 23, 8), 0.008), { depth: 0.004, bevel: 0.001, lift: 0.023, round: 0 }))
    .build();
}

export type CoreGeometry = ReturnType<typeof buildCore>;

export function buildCore() {
  return {
    socket: socket(),
    shell: shellPetal(),
    rings: RING_RADII.map((_, i) => coreRing(i)),
    nodes: ["V", "K", "P", "H", "R", "O"].map(coreNode),
  };
}
