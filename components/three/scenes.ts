/** Where each page's subject stands. The camera travels between them. */
export const PLACE = {
  robot: [0, 0, 0],
  graph: [10, -1, 0],
  lab: [-11, -1, 0],
} as const satisfies Record<string, [number, number, number]>;

export type SceneName = keyof typeof PLACE;

export const sceneOf = (pathname: string): SceneName =>
  pathname === "/visualize" ? "graph" : pathname === "/lab" ? "lab" : "robot";
