import { prf } from "./prf";

export const NODES = ["V", "K", "P", "H", "R", "O"] as const;
export type NodeId = (typeof NODES)[number];
export type Path = readonly NodeId[];

export const ROUNDS = 4;

/** Neighbours that are not allowed: both only move positions, or both only substitute. */
export const FORBIDDEN: readonly (readonly [NodeId, NodeId])[] = [
  ["R", "O"],
  ["K", "P"],
];

export const isAllowed = (a: NodeId, b: NodeId): boolean =>
  !FORBIDDEN.some(([x, y]) => (a === x && b === y) || (a === y && b === x));

/** Every path that visits all six nodes once, in lexicographic order by node index. */
export const PATHS: readonly Path[] = (() => {
  const found: Path[] = [];
  const walk = (path: NodeId[]) => {
    if (path.length === NODES.length) {
      found.push([...path]);
      return;
    }
    for (const next of NODES) {
      const last = path.at(-1);
      if (path.includes(next) || (last && !isAllowed(last, next))) continue;
      walk([...path, next]);
    }
  };
  walk([]);
  return found;
})();

export function pathForRound(coreKey: Uint8Array, round: number): Path {
  const number = new DataView(prf(coreKey, `path${round}`, 8).buffer).getBigUint64(0);
  return PATHS[Number(number % BigInt(PATHS.length))];
}

export const allPaths = (coreKey: Uint8Array): Path[] =>
  Array.from({ length: ROUNDS }, (_, r) => pathForRound(coreKey, r));
