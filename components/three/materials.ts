import * as THREE from "three";
import type { MaterialName } from "./core-geometry";

/** Fine surface grain, so that metal does not look like plastic. `stretch` turns it into brushing. */
function grain(stretch: number, low: number, high: number) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    let value = Math.random();
    for (let x = 0; x < size; x++) {
      if (x % stretch === 0) value = Math.random();
      const v = Math.round((low + (high - low) * value) * 255);
      data.set([v, v, v, 255], (y * size + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.repeat.set(3.2, 3.2);
  texture.needsUpdate = true;
  return texture;
}

export type Materials = Record<MaterialName, THREE.Material> & { glow: THREE.MeshBasicMaterial; glass: THREE.MeshPhysicalMaterial };

export function createMaterials(): Materials {
  const cast = grain(1, 0.82, 1);
  const brushed = grain(32, 0.6, 1);
  return {
    armour: new THREE.MeshPhysicalMaterial({
      color: "#30343b",
      metalness: 0.78,
      roughness: 0.38,
      roughnessMap: cast,
      clearcoat: 0.45,
      clearcoatRoughness: 0.32,
    }),
    satin: new THREE.MeshPhysicalMaterial({
      color: "#555b65",
      metalness: 0.85,
      roughness: 0.46,
      roughnessMap: cast,
    }),
    dark: new THREE.MeshStandardMaterial({ color: "#111316", metalness: 0.5, roughness: 0.62 }),
    copper: new THREE.MeshStandardMaterial({
      color: "#d08a52",
      metalness: 1,
      roughness: 0.34,
      roughnessMap: brushed,
    }),
    rubber: new THREE.MeshStandardMaterial({ color: "#101113", metalness: 0.1, roughness: 0.66 }),
    bone: new THREE.MeshStandardMaterial({ color: "#d9d4cb", metalness: 0, roughness: 0.6 }),
    glow: new THREE.MeshBasicMaterial({ color: "#ff6a1a", toneMapped: false }),
    glass: new THREE.MeshPhysicalMaterial({
      color: "#08090b",
      metalness: 0,
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      ior: 1.6,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.FrontSide,
    }),
  };
}

/** Dark steel for the chest core, the graph and the lab. Only the light is orange. */
export function createSteel(): Materials {
  const m = createMaterials();
  const tone = (name: "armour" | "satin" | "copper" | "dark", color: string, roughness: number, metalness: number) => {
    const material = m[name] as THREE.MeshStandardMaterial;
    material.color.set(color);
    material.roughness = roughness;
    material.metalness = metalness;
  };
  tone("satin", "#62676e", 0.5, 0.88);
  tone("copper", "#9a9fa5", 0.3, 0.95);
  tone("armour", "#565a60", 0.42, 0.85);
  tone("dark", "#26292d", 0.55, 0.7);
  m.glow.color.set("#ff7a1a");
  return m;
}
