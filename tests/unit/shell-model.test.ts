import * as THREE from "three";
import { expect, it } from "vitest";
import { buildLab } from "@/components/three/lab-geometry";
import { loadShell, pickShell } from "@/components/three/shell-model";
import { CIPHERS } from "@/lib/ciphers";

it("takes known parts from a model, keeps their place and ignores the rest", () => {
  const scene = new THREE.Group();
  const holder = new THREE.Group();
  holder.position.set(0, 2, 0);
  const helmet = new THREE.Mesh(new THREE.BoxGeometry());
  helmet.name = "helmet";
  helmet.position.set(1, 0, 0);
  const other = new THREE.Mesh(new THREE.BoxGeometry());
  other.name = "camera_stand";
  scene.add(holder.add(helmet, other));

  const shell = pickShell(scene);
  expect(Object.keys(shell)).toEqual(["helmet"]);
  expect(shell.helmet!.position.toArray()).toEqual([1, 2, 0]);
});

it("uses the coded robot when there is no model", async () => {
  expect(await loadShell()).toEqual({});
});

it("has a clean 3D module for each of the 12 ciphers", () => {
  const { mechanisms } = buildLab();
  expect(Object.keys(mechanisms).sort()).toEqual(CIPHERS.map((c) => c.id).sort());
  for (const [id, parts] of Object.entries(mechanisms)) {
    for (const { geometry } of parts.flat()) {
      expect(geometry.attributes.position.array.every(Number.isFinite), id).toBe(true);
    }
  }
});
