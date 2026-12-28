/** The machines of the Graph page: six hexagonal nodes and the frame behind them. */
import * as THREE from "three";
import type { MaterialName, PartGeometry } from "./core-geometry";
import { Assembly, flat, lathe, lettering, plate, polygon, ring, type Point } from "./geometry";

const facing = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const TAU = Math.PI * 2;
/** Turned from a profile of [radius, depth] points, with six flat sides and a corner at the top. */
const hex = (points: Point[]) => lathe(points, 6, 0.3).applyMatrix4(facing);

export const FRAME = 1.4;

function node(letter: string): { body: PartGeometry; line: THREE.BufferGeometry; mark: THREE.BufferGeometry } {
  const a = new Assembly<MaterialName>();
  a.add("satin", hex([[0, -0.11], [0.15, -0.11], [0.196, -0.088], [0.214, -0.066], [0.214, 0.022], [0.197, 0.05], [0.178, 0.05], [0.172, 0.026], [0, 0.026]]));
  a.add("dark", hex([[0.2145, -0.042], [0.218, -0.038], [0.218, -0.014], [0.2145, -0.01]]));
  a.add("armour", hex([[0.142, 0.026], [0.142, 0.046], [0.126, 0.064], [0.104, 0.064], [0.1, 0.057], [0, 0.057]]));
  for (let i = 0; i < 6; i++) {
    a.add("copper", new THREE.CylinderGeometry(0.0062, 0.0062, 0.008, 18).applyMatrix4(facing).translate(0, 0.1875, 0.052).rotateZ((i / 6) * TAU));
    // A socket on every side, where the links go in.
    a.add("copper", new THREE.BoxGeometry(0.018, 0.074, 0.04).translate(0.192, 0, -0.028).rotateZ(((i + 0) / 6) * TAU));
  }
  return {
    body: a.build(),
    line: hex([[0.162, 0.0262], [0.162, 0.034], [0.152, 0.034], [0.152, 0.0262]]),
    mark: lettering(letter, 0.112, 0.95, 0.007).translate(0, 0, 0.0575),
  };
}

export function buildGraph() {
  const frame = new Assembly<MaterialName>();
  frame.add("satin", ring(FRAME, 0.03, 0.045));
  frame.add("dark", ring(FRAME - 0.035, 0.012, 0.03, 0.002));
  for (let i = 0; i < 72; i++) {
    const long = i % 18 === 0;
    frame.add(long ? "copper" : "dark", new THREE.BoxGeometry(long ? 0.018 : 0.006, long ? 0.1 : 0.034, 0.02).translate(0, FRAME - (long ? 0 : 0.06), 0.006).rotateZ((i / 72) * TAU));
  }
  const cross = plate(
    flat,
    polygon([[-0.01, 0.01], [-0.01, 0.055], [0.01, 0.055], [0.01, 0.01], [0.055, 0.01], [0.055, -0.01], [0.01, -0.01], [0.01, -0.055], [-0.01, -0.055], [-0.01, -0.01], [-0.055, -0.01], [-0.055, 0.01]]),
    { depth: 0.02, bevel: 0.003, closed: true },
  ).rotateZ(Math.PI / 4);
  return {
    nodes: ["V", "K", "P", "H", "R", "O"].map(node),
    frame: frame.build(),
    /** One light for each of the four rounds, clockwise from the top. */
    rounds: [0, 1, 2, 3].map((i) => new THREE.TorusGeometry(FRAME, 0.0055, 8, 90, TAU / 4 - 0.12).rotateZ(TAU / 4 - ((i + 1) / 4) * TAU + 0.06).translate(0, 0, 0.026)),
    cross,
    stop: hex([[0, 0], [0.098, 0], [0.104, 0.006], [0.104, 0.014], [0.096, 0.022], [0, 0.022]]),
    digits: [1, 2, 3, 4, 5, 6].map((n) => lettering(String(n), 0.062, 0.95, 0.005)),
  };
}

export type GraphGeometry = ReturnType<typeof buildGraph>;
