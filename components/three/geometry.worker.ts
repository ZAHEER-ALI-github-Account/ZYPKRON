import type { BufferGeometry } from "three";
import { buildLab } from "./lab-geometry";
import { buildRobot } from "./robot-geometry";

/** Builds the models away from the page, so scrolling and typing never stall. */
const buffers: ArrayBuffer[] = [];
const pack = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(pack);
  if (value && typeof value === "object") {
    const g = value as BufferGeometry;
    if (g.isBufferGeometry) {
      const arrays = ["position", "normal", "uv"].map((name) => new Float32Array(g.getAttribute(name).array));
      buffers.push(...arrays.map((a) => a.buffer));
      return { packed: arrays };
    }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, pack(v)]));
  }
  return value;
};

self.onmessage = ({ data }: MessageEvent<"robot" | "lab">) => {
  const packed = pack(data === "lab" ? buildLab() : buildRobot());
  self.postMessage(packed, { transfer: buffers });
};
