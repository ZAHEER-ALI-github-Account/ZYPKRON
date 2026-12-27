import { expect, it } from "vitest";
import { buildRobot, type PartGeometry } from "@/components/three/robot-geometry";

it("builds every robot part with clean geometry and a sensible size", () => {
  const robot = buildRobot();
  const { eyePath, ...meshes } = robot;
  expect(eyePath).toHaveLength(4);
  expect(eyePath.flat().every(Number.isFinite)).toBe(true);
  const parts: [string, PartGeometry][] = Object.entries(meshes).flatMap(([name, part]): [string, PartGeometry][] =>
    name === "rings"
      ? robot.rings.map((r, i) => [`ring${i}`, r])
      : name === "nodes"
        ? robot.nodes.map((n, i) => [`node${i}`, n.body])
        : [[name, part as PartGeometry]],
  );
  let triangles = 0;
  for (const [name, part] of parts) {
    for (const { geometry } of part) {
      const { position, normal } = geometry.attributes;
      triangles += position.count / 3;
      expect(position.array.every(Number.isFinite), `${name} position`).toBe(true);
      expect(normal.array.every(Number.isFinite), `${name} normal`).toBe(true);
    }
  }
  expect(parts.length).toBeGreaterThan(20);
  expect(triangles).toBeLessThan(400_000);
});
