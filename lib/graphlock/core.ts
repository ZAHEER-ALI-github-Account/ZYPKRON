import type { Bytes } from "./bytes";
import { pathForRound, ROUNDS } from "./graph";
import { TRANSFORMS, vicChain } from "./nodes";
import { prf } from "./prf";
import type { StepId } from "./trace";

const BLOCK = 16;

/** `step` is null for the starting bytes. */
export type OnStep = (round: number, step: StepId | null, bytes: Uint8Array) => void;

export function pad(message: Uint8Array): Bytes {
  const count = BLOCK - (message.length % BLOCK);
  const out = new Uint8Array(message.length + count).fill(count);
  out.set(message);
  return out;
}

export function unpad(data: Uint8Array): Bytes {
  const count = data[data.length - 1];
  const valid =
    count >= 1 && count <= BLOCK && count <= data.length && data.slice(-count).every((b) => b === count);
  if (!valid) throw new Error("bad padding");
  return Uint8Array.from(data.subarray(0, -count));
}

function xorKeystream(d: Uint8Array, key: Uint8Array): Bytes {
  const stream = prf(key, "vernam", d.length);
  return Uint8Array.from(d, (b, i) => b ^ stream[i]);
}

export function coreEncrypt(message: Uint8Array, key: Uint8Array, onStep?: OnStep): Bytes {
  let d = pad(message);
  onStep?.(0, null, d);
  for (let r = 0; r < ROUNDS; r++) {
    d = vicChain(d, prf(key, `vic${r}`, 2), false);
    onStep?.(r, "VIC", d);
    for (const node of pathForRound(key, r)) {
      d = TRANSFORMS[node](d, key, `${r}${node}`, false);
      onStep?.(r, node, d);
    }
  }
  d = xorKeystream(d, key);
  onStep?.(ROUNDS, "VERNAM", d);
  return d;
}

export function coreDecrypt(body: Uint8Array, key: Uint8Array, onStep?: OnStep): Bytes {
  onStep?.(ROUNDS, null, body);
  let d = xorKeystream(body, key);
  onStep?.(ROUNDS, "VERNAM", d);
  for (let r = ROUNDS - 1; r >= 0; r--) {
    for (const node of [...pathForRound(key, r)].reverse()) {
      d = TRANSFORMS[node](d, key, `${r}${node}`, true);
      onStep?.(r, node, d);
    }
    d = vicChain(d, prf(key, `vic${r}`, 2), true);
    onStep?.(r, "VIC", d);
  }
  return unpad(d);
}
