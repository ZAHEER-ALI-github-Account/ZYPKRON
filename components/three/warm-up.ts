import * as THREE from "three";

/** Layer 31 hides a mesh without touching the `visible` flags, which belong to the animations. */
const PARKED = 31;

/**
 * Builds every shader beside the page, then lets the graphics card use them one material at a time, a frame apart.
 * Doing it all in the first picture would freeze the page. Only one hidden pixel is drawn.
 */
export async function warmUp(
  { gl, scene, camera }: { gl: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.Camera },
  root: THREE.Object3D,
  stopped: () => boolean,
) {
  await gl.compileAsync(scene, camera);
  const groups = new Map<THREE.Material, { mesh: THREE.Mesh; mask: number }[]>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    groups.set(material, [...(groups.get(material) ?? []), { mesh, mask: mesh.layers.mask }]);
  });
  const all = [...groups.values()];
  all.flat().forEach(({ mesh }) => mesh.layers.set(PARKED));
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
  all.flat().forEach(({ mesh, mask }) => (mesh.layers.mask = mask));
}
