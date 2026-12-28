import * as THREE from "three";

/** Layer 31 hides a mesh without touching the `visible` flags, which belong to the animations. */
const PARKED = 31;

/** Roots whose meshes are hidden now, with the promise that ends when they are back. */
const busy = new WeakMap<THREE.Object3D, Promise<void>>();

/**
 * Builds every shader beside the page, then lets the graphics card use them one material at a time, a frame apart.
 * Doing it all in the first picture would freeze the page. Only one hidden pixel is drawn.
 *
 * It hides the meshes for a moment, so two runs must never overlap: the second would take "hidden" for their
 * normal state and leave them hidden for good. React's Strict Mode starts it twice.
 */
export async function warmUp(
  { gl, scene, camera }: { gl: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera },
  root: THREE.Object3D,
  stopped: () => boolean,
) {
  await gl.compileAsync(scene, camera);
  while (busy.has(root)) await busy.get(root);
  if (stopped()) return;
  const run = drawParts(gl, scene, camera, root, stopped).finally(() => busy.delete(root));
  busy.set(root, run);
  await run;
}

async function drawParts(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, root: THREE.Object3D, stopped: () => boolean) {
  const groups = new Map<THREE.Material, { mesh: THREE.Mesh; mask: number }[]>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    groups.set(material, [...(groups.get(material) ?? []), { mesh, mask: mesh.layers.mask }]);
  });
  const all = [...groups.values()];
  all.flat().forEach(({ mesh }) => mesh.layers.set(PARKED));
  try {
    for (const group of all) {
      await new Promise(requestAnimationFrame);
      if (stopped()) break;
      group.forEach(({ mesh, mask }) => (mesh.layers.mask = mask));
      const shown = root.visible;
      const { autoUpdate, needsUpdate } = gl.shadowMap;
      root.visible = true;
      gl.shadowMap.needsUpdate = true;
      gl.setScissor(0, 0, 1, 1);
      gl.setScissorTest(true);
      gl.render(scene, camera);
      gl.setScissorTest(false);
      root.visible = shown;
      Object.assign(gl.shadowMap, { autoUpdate, needsUpdate });
      group.forEach(({ mesh }) => mesh.layers.set(PARKED));
    }
  } finally {
    all.flat().forEach(({ mesh, mask }) => (mesh.layers.mask = mask));
  }
}
