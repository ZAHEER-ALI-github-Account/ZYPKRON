import type { BufferGeometry } from "three";
import { expect, it } from "vitest";
import { buildCore } from "@/components/three/core-geometry";
import { buildLab } from "@/components/three/lab-geometry";
import { CIPHERS } from "@/lib/ciphers";

const clean = ({ attributes }: BufferGeometry) =>
  [attributes.position, attributes.normal].every((a) => a.count > 0 && a.array.every(Number.isFinite));

it("builds the GraphLock Core with clean geometry: a bowl, 4 rings, 6 nodes and the AES shell", () => {
  const core = buildCore();
  expect(core.rings).toHaveLength(4);
  expect(core.nodes).toHaveLength(6);
  const parts = [core.socket, core.shell, ...core.rings, ...core.nodes.map((n) => n.body)].flat().map((p) => p.geometry);
  const all = [...parts, ...core.nodes.map((n) => n.mark)];
  expect(all.every(clean)).toBe(true);
  expect(all.reduce((n, g) => n + g.attributes.position.count / 3, 0)).toBeLessThan(150_000);
});

it("has a clean 3D module for each of the 12 ciphers", () => {
  const { mechanisms } = buildLab();
  expect(Object.keys(mechanisms).sort()).toEqual(CIPHERS.map((c) => c.id).sort());
  for (const [id, parts] of Object.entries(mechanisms)) {
    expect(parts.flat().every((p) => clean(p.geometry)), id).toBe(true);
  }
});
