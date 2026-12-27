import type { Material } from "three";
import type { Materials } from "./materials";
import type { PartGeometry } from "./robot-geometry";

const UNLIT = new Set(["glow", "glass"]);

/** Draws one part. `glow` replaces the light material, so that parts can light up on their own. */
export function Part({ part, materials, glow }: { part: PartGeometry; materials: Materials; glow?: Material }) {
  return part.map(({ material, geometry }) => (
    <mesh
      key={material}
      geometry={geometry}
      material={material === "glow" && glow ? glow : materials[material]}
      castShadow={!UNLIT.has(material)}
      receiveShadow={!UNLIT.has(material)}
    />
  ));
}
