import type { BufferGeometry } from "three";
import { buildGraph } from "./graph-geometry";
import { buildLab } from "./lab-geometry";
import { buildCore } from "./core-geometry";

/** Builds the models away from the page, so scrolling and typing never stall. */
const buffers: ArrayBuffer[] = [];
const pack = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(pack);
  if (value && typeof value === "object") {
    const source = value as BufferGeometry;
    if (source.isBufferGeometry) {
      // Only plain triangles travel to the page, so shared corners are written out first.
      const g = source.index ? source.toNonIndexed() : source;
      const arrays = ["position", "normal", "uv"].map((name) => new Float32Array(g.getAttribute(name).array));
      buffers.push(...arrays.map((a) => a.buffer));
      return { packed: arrays };
    }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, pack(v)]));
  }
  return value;
};

self.onmessage = ({ data }: MessageEvent<"core" | "graph" | "lab">) => {
  const packed = pack(data === "lab" ? buildLab() : data === "graph" ? buildGraph() : buildCore());
  self.postMessage(packed, { transfer: buffers });
};
