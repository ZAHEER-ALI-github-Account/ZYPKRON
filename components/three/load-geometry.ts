import * as THREE from "three";
import type { LabGeometry } from "./lab-geometry";
import type { RobotGeometry } from "./robot-geometry";

const unpack = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(unpack);
  if (value && typeof value === "object") {
    if ("packed" in value) {
      const [position, normal, uv] = value.packed as Float32Array[];
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(position, 3));
      g.setAttribute("normal", new THREE.BufferAttribute(normal, 3));
      g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      return g;
    }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, unpack(v)]));
  }
  return value;
};

function build<T>(what: "robot" | "lab"): Promise<T> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./geometry.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }) => {
      worker.terminate();
      resolve(unpack(data) as T);
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error(`The 3D model (${what}) could not be built.`));
    };
    worker.postMessage(what);
  });
}

let robot: Promise<RobotGeometry> | undefined;
let lab: Promise<LabGeometry> | undefined;

export const loadRobot = () => (robot ??= build<RobotGeometry>("robot"));
export const loadLab = () => (lab ??= build<LabGeometry>("lab"));
