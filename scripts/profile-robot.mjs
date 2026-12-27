// Prints triangles per robot part. Usage: node scripts/profile-robot.mjs
import { build } from "rolldown";
await build({ input: "components/three/robot-geometry.ts", output: { file: "node_modules/.cache/z/robot.mjs" }, logLevel: "silent" });
const { buildRobot } = await import("../node_modules/.cache/z/robot.mjs");
const start = performance.now();
const robot = buildRobot();
console.log(`built in ${Math.round(performance.now() - start)} ms`);
let total = 0;
for (const [name, value] of Object.entries(robot)) {
  const parts = name === "nodes" ? value.flatMap((n) => n.body) : value.flat();
  const counts = {};
  for (const { material, geometry } of parts) {
    const triangles = geometry.attributes.position.count / 3;
    counts[material] = (counts[material] ?? 0) + triangles;
    total += triangles;
  }
  console.log(name.padEnd(14), JSON.stringify(counts));
}
console.log("total", total);
