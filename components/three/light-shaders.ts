import * as THREE from "three";

const started = new WeakMap<THREE.WebGLRenderer, Promise<void>>();

/**
 * three.js turns the studio lamps into a reflection map with two heavy shaders, and normally waits for them.
 * Here a rehearsal without a renderer tells which materials it needs, and they are built beside the page.
 * Scenes with an `Environment` wait for this promise with `use`.
 */
export function lightShaders(gl: THREE.WebGLRenderer): Promise<void> {
  let promise = started.get(gl);
  if (!promise) started.set(gl, (promise = build(gl).catch(() => {})));
  return promise;
}

async function build(gl: THREE.WebGLRenderer) {
  const found = new Set<THREE.Material>();
  const rehearsal = {
    coordinateSystem: gl.coordinateSystem,
    xr: { enabled: false },
    state: { buffers: { depth: { getReversed: () => false } } },
    getRenderTarget: () => null,
    getActiveCubeFace: () => 0,
    getActiveMipmapLevel: () => 0,
    setRenderTarget() {},
    clear() {},
    render: (mesh: THREE.Mesh) => found.add(mesh.material as THREE.Material),
  };
  const source = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
  const generator = new THREE.PMREMGenerator(rehearsal as unknown as THREE.WebGLRenderer);
  generator.fromCubemap(source.texture as THREE.CubeTexture);

  const scene = new THREE.Scene();
  const box = new THREE.BoxGeometry(5, 5, 5);
  found.forEach((material) => scene.add(new THREE.Mesh(box, material)));
  // The same kind of target as the real map, because it is part of a shader's identity.
  const before = gl.getRenderTarget();
  gl.setRenderTarget(source);
  const ready = gl.compileAsync(scene, new THREE.PerspectiveCamera());
  gl.setRenderTarget(before);
  await ready;
  source.dispose();
  // The materials are kept on purpose: three.js finds their finished shaders when it makes the real map.
}
