import type { BufferGeometry } from "three";
import { buildRobot } from "./robot-geometry";

/** Builds the robot away from the page, so scrolling and typing never stall. */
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

const packed = pack(buildRobot());
self.postMessage(packed, { transfer: buffers });
