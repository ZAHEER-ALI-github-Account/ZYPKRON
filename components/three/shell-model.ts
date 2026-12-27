/**
 * Optional outer shell. If public/models/robot.glb exists when the site is built, its named parts
 * replace the coded armour. The coded core, eye, animation and states stay the same.
 */
import * as THREE from "three";

export const SHELL_PARTS = [
  "helmet",
  "visor",
  "jaw",
  "neck",
  "collar",
  "torso",
  "back",
  "doorLeft",
  "doorRight",
  "shoulderLeft",
  "shoulderRight",
  "armLeft",
  "armRight",
] as const;
export type ShellPart = (typeof SHELL_PARTS)[number];
export type Shell = Partial<Record<ShellPart, THREE.Object3D>>;

/** Picks the known parts out of a model. Each one is moved to the robot's own coordinates. */
export function pickShell(scene: THREE.Object3D): Shell {
  scene.updateMatrixWorld(true);
  const shell: Shell = {};
  for (const name of SHELL_PARTS) {
    const found = scene.getObjectByName(name);
    if (!found) continue;
    const part = found.clone(true);
    found.matrixWorld.decompose(part.position, part.quaternion, part.scale);
    part.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    });
    shell[name] = part;
  }
  return shell;
}

let shell: Promise<Shell> | undefined;

/** Without a model, or if it cannot be read, the coded robot is used. */
export function loadShell(): Promise<Shell> {
  shell ??= process.env.NEXT_PUBLIC_ROBOT_MODEL
    ? import("three/addons/loaders/GLTFLoader.js")
        .then(({ GLTFLoader }) => new GLTFLoader().loadAsync("/models/robot.glb"))
        .then((model) => pickShell(model.scene))
        .catch(() => ({}))
    : Promise.resolve({});
  return shell;
}
