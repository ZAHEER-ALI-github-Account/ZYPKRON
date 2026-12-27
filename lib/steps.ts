import type { NodeId } from "./graphlock/graph";
import type { StepId } from "./graphlock/trace";

export interface StepInfo {
  name: string;
  source: string;
  does: string;
}

export const STEP_INFO: Record<StepId, StepInfo> = {
  V: {
    name: "Shift",
    source: "Vigenere",
    does: "Adds a different secret number to each byte.",
  },
  K: {
    name: "Table",
    source: "Monoalphabetic with keyword",
    does: "Swaps each byte for another, using a secret table of 256 values.",
  },
  P: {
    name: "Pairs",
    source: "Playfair",
    does: "Moves two bytes at a time around a secret 16x16 grid.",
  },
  H: {
    name: "Matrix",
    source: "Hill",
    does: "Mixes two neighbouring bytes with a secret 2x2 matrix.",
  },
  R: {
    name: "Zigzag",
    source: "Rail Fence",
    does: "Reorders the bytes by reading a zigzag. The values stay the same.",
  },
  O: {
    name: "Spiral",
    source: "Route",
    does: "Reorders the bytes by reading a spiral. The values stay the same.",
  },
  VIC: {
    name: "Chain",
    source: "VIC",
    does: "Adds each byte to its neighbour, forwards and then backwards, so a change spreads to every byte.",
  },
  VERNAM: {
    name: "Keystream",
    source: "Vernam",
    does: "Combines every byte with a keystream made from the key, using XOR.",
  },
};

/** Short cipher names, for labels next to a node. */
export const CIPHER_NAME: Record<StepId, string> = {
  V: "Vigenere",
  K: "Keyword",
  P: "Playfair",
  H: "Hill",
  R: "Rail Fence",
  O: "Route",
  VIC: "VIC chain",
  VERNAM: "Vernam keystream",
};

export const nodeLabel = (id: NodeId) => `${id} ${STEP_INFO[id].source}`;
