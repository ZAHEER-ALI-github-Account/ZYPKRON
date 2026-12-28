import * as THREE from "three";
import type { GraphGeometry } from "./graph-geometry";
import type { LabGeometry } from "./lab-geometry";
import type { CoreGeometry } from "./core-geometry";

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

function build<T>(what: "core" | "graph" | "lab"): Promise<T> {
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

let core: Promise<CoreGeometry> | undefined;
let graph: Promise<GraphGeometry> | undefined;
let lab: Promise<LabGeometry> | undefined;

export const loadCore = () => (core ??= build<CoreGeometry>("core"));
export const loadGraph = () => (graph ??= build<GraphGeometry>("graph"));
export const loadLab = () => (lab ??= build<LabGeometry>("lab"));
