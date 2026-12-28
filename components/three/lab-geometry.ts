/** Twelve small machines for the Cipher Lab. Every one shares a case and has its own mechanism inside. */
import * as THREE from "three";
import { Assembly, cable, flat, lathe, lettering, plate, ring, strip, type Point } from "./geometry";
import type { MaterialName, PartGeometry } from "./core-geometry";

const facing = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const box = (w: number, h: number, d: number, bevel = 0.008) =>
  plate(flat, [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], { depth: d, bevel, round: 0.012, closed: true, maxEdge: 1 });
const ball = (r: number) => new THREE.SphereGeometry(r, 28, 18);
const build = (fill: (a: Assembly<MaterialName>) => void): PartGeometry => {
  const a = new Assembly<MaterialName>();
  fill(a);
  return a.build();
};

/** Straight track in the xy plane. */
const track = (points: readonly Point[], width: number, depth = 0.014) =>
  plate(flat, strip(points, width), { depth, bevel: 0.003, round: 0, maxEdge: 1 });

/** Clockwise inward spiral on a square grid, from the top-left. */
export const SPIRAL: Point[] = [[-0.2, 0.2], [0.2, 0.2], [0.2, -0.2], [-0.2, -0.2], [-0.2, 0.08], [0.09, 0.08], [0.09, -0.08], [-0.07, -0.08], [-0.07, -0.01]];

/** Letters or ticks around a disc, so that turning is easy to see. */
function dial(r: number, ticks: number, wide = 0.045) {
  return build((a) => {
    a.add("satin", ring(r, wide, 0.04));
    for (let i = 0; i < ticks; i++) {
      a.add(
        i ? "dark" : "glow",
        new THREE.BoxGeometry(i ? 0.005 : 0.012, wide * 0.6, 0.006).translate(0, r, 0.022).rotateZ((-i / ticks) * Math.PI * 2),
      );
    }
  });
}

const spot = (material: MaterialName, g: () => THREE.BufferGeometry) => build((a) => a.add(material, g()));

export type Mechanism = PartGeometry[];

export function buildLab() {
  const rim = build((a) => {
    // The same hexagon as the robot's chest, with flat sides at the top and bottom.
    const hex = (points: Point[]) => lathe(points, 6, 0.3).rotateY(Math.PI / 6).applyMatrix4(facing);
    a.add("armour", hex([[0.38, -0.12], [0.455, -0.1], [0.478, -0.078], [0.478, 0.046], [0.46, 0.07], [0.424, 0.07], [0.41, 0.054], [0.41, -0.06]]));
    a.add("dark", hex([[0.415, -0.055], [0, -0.055]]), hex([[0, -0.13], [0.38, -0.12]]));
    a.add("satin", hex([[0.4785, -0.046], [0.485, -0.04], [0.485, -0.004], [0.4785, 0.002]]));
    a.add("glow", hex([[0.4475, 0.0702], [0.4475, 0.0735], [0.4415, 0.0735], [0.4415, 0.0702]]));
    a.add("satin", box(0.2, 0.09, 0.05).translate(0, -0.425, 0.028));
    for (let i = 0; i < 6; i++) {
      a.add("copper", new THREE.CylinderGeometry(0.0085, 0.0085, 0.01, 18).applyMatrix4(facing).translate(0.4425, 0, 0.073).rotateZ((i / 6) * Math.PI * 2));
    }
  });
  /** One half of the shutter that covers the mechanism. */
  const shutter = build((a) => {
    const s = 0.4;
    const h = s * Math.cos(Math.PI / 6);
    a.add("satin", plate(flat, [[0.004, -h], [s / 2, -h], [s, 0], [s / 2, h], [0.004, h]], { depth: 0.022, bevel: 0.007, round: 0.01, closed: true, maxEdge: 1 }));
    a.add("armour", plate(flat, [[0.05, -0.27], [0.15, -0.27], [0.305, 0], [0.15, 0.27], [0.05, 0.27]], { depth: 0.016, bevel: 0.006, round: 0.014, lift: 0.02, maxEdge: 1 }));
    a.add("glow", track([[0.024, -0.29], [0.024, 0.29]], 0.004, 0.005).translate(0, 0, 0.021));
  });

  const mechanisms: Record<string, Mechanism> = {
    // An inner alphabet turns against an outer one.
    caesar: [dial(0.285, 26), dial(0.2, 26), spot("copper", () => lathe([[0, -0.02], [0.12, -0.02], [0.13, 0], [0.12, 0.03], [0.05, 0.04], [0, 0.04]], 64).applyMatrix4(facing))],
    // Two halves change places: 13 letters each way.
    rot13: [
      dial(0.29, 26),
      build((a) => {
        const half = Array.from({ length: 25 }, (_, i): Point => [Math.cos((i / 24) * Math.PI) * 0.22, Math.sin((i / 24) * Math.PI) * 0.22 + 0.006]);
        a.add("copper", plate(flat, half, { depth: 0.04, bevel: 0.008, round: 0.008, closed: true }));
        a.add("satin", plate(flat, half, { depth: 0.04, bevel: 0.008, round: 0.008, closed: true }).rotateZ(Math.PI));
        a.add("dark", lettering("1", 0.09, 1, 0.006).translate(-0.045, 0.1, 0.04), lettering("3", 0.09, 1, 0.006).translate(0.045, 0.1, 0.04));
      }),
    ],
    // Plug-board pins that swap places.
    monoalphabetic: [
      build((a) => {
        for (const y of [-0.17, 0.17]) a.add("satin", box(0.5, 0.05, 0.05).translate(0, y, -0.02));
      }),
      ...[0, 1, 2, 3, 4].map(() =>
        build((a) => {
          a.add("copper", new THREE.CylinderGeometry(0.012, 0.012, 0.3, 20).translate(0, 0, 0.02));
          a.add("dark", ball(0.03).translate(0, 0.15, 0.03), ball(0.03).translate(0, -0.15, 0.03));
        }),
      ),
    ],
    // A key that turns in its lock.
    "monoalphabetic-keyword": [
      build((a) => a.add("satin", ring(0.27, 0.05, 0.05)).add("dark", ring(0.22, 0.02, 0.03))),
      build((a) => {
        a.add("copper", ring(0.075, 0.03, 0.03).translate(0, 0.12, 0.02), box(0.032, 0.26, 0.03).translate(0, -0.07, 0.005));
        for (const [y, w] of [[-0.18, 0.08], [-0.13, 0.05], [-0.085, 0.07]] as const) a.add("copper", box(w, 0.026, 0.026, 0.004).translate(w / 2, y, 0.007));
      }),
    ],
    // One stem with several outlets. A different one answers each time.
    homophonic: [
      build((a) => {
        a.add("satin", lathe([[0, -0.03], [0.075, -0.03], [0.085, 0], [0.06, 0.05], [0, 0.055]], 48).applyMatrix4(facing));
        for (let i = 0; i < 7; i++) a.add("copper", new THREE.CylinderGeometry(0.009, 0.009, 0.16, 16).translate(0, 0.14, 0).rotateZ((i / 7) * Math.PI * 2));
      }),
      ...Array.from({ length: 7 }, () => build((a) => a.add("dark", ring(0.045, 0.016, 0.04)).add("glow", ball(0.03)))),
    ],
    // A 5x5 square whose tiles rise in pairs.
    playfair: Array.from({ length: 25 }, () => build((a) => a.add("satin", box(0.082, 0.082, 0.04)).add("copper", box(0.03, 0.03, 0.006, 0.002).translate(0, 0, 0.039)))),
    // A 2x2 matrix that turns like one.
    hill: [
      build((a) => {
        for (const s of [1, -1]) a.add("copper", track([[0.17 * s, 0.26], [0.25 * s, 0.26], [0.25 * s, -0.26], [0.17 * s, -0.26]], 0.024, 0.04));
      }),
      ...[0, 1, 2, 3].map((i) => build((a) => a.add(i % 3 ? "satin" : "copper", box(0.15, 0.15, 0.07)).add("dark", box(0.07, 0.07, 0.01, 0.003).translate(0, 0, 0.068)))),
    ],
    // A stack of alphabets, each with its own shift.
    vigenere: [0.29, 0.232, 0.174, 0.116, 0.058].map((r) => dial(r, Math.round(r * 90), 0.036)),
    // Message and key slide into each other like a zip.
    vernam: [1, -1].map((s) =>
      build((a) => {
        a.add(s > 0 ? "satin" : "copper", box(0.56, 0.05, 0.05).translate(0, 0.15 * s, 0));
        for (let i = 0; i < 6; i++) a.add(s > 0 ? "satin" : "copper", box(0.034, 0.16, 0.04, 0.005).translate(-0.23 + i * 0.09 + (s > 0 ? 0 : 0.045), 0.06 * s, 0.004));
      }),
    ),
    // Beads on a line: each one passes its movement to the next.
    vic: [
      build((a) => a.add("dark", cable([[-0.29, 0, 0], [0, 0, 0], [0.29, 0, 0]], 0.007))),
      ...Array.from({ length: 7 }, (_, i) => build((a) => a.add(i % 2 ? "copper" : "satin", ball(0.038)))),
    ],
    // A bead that zigzags between three rails.
    "rail-fence": [
      build((a) => {
        for (const y of [0.13, 0, -0.13]) a.add("satin", box(0.58, 0.018, 0.024, 0.004).translate(0, y, -0.02));
        a.add("copper", track([[-0.26, 0.13], [-0.13, -0.13], [0, 0.13], [0.13, -0.13], [0.26, 0.13]], 0.01, 0.01));
      }),
      spot("glow", () => ball(0.03)),
    ],
    // A bead that follows a spiral to the centre.
    route: [build((a) => a.add("copper", track(SPIRAL, 0.016, 0.02))), spot("glow", () => ball(0.03))],
  };

  const labels = Array.from({ length: 12 }, (_, i) => lettering(String(i + 1).padStart(2, "0"), 0.06, 0.9, 0.004));
  return { rim, shutter, mechanisms, labels };
}

export type LabGeometry = ReturnType<typeof buildLab>;
