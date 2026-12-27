/** Fixed-salt helpers for the Graph View and the avalanche demo. They never produce a real message. */
import { fromHex, utf8 } from "./bytes";
import { coreEncrypt } from "./core";
import { allPaths } from "./graph";
import { deriveKeys } from "./seal";
import { TRACE_BYTES, type Trace, type TraceStep } from "./trace";

/** The salt of tests/vectors.json, so that the pages, the design and the tests show the same paths. */
const DEMO_SALT = fromHex("000102030405060708090a0b0c0d0e0f");

export async function demoTrace(text: string, password: string): Promise<Trace> {
  const { core } = await deriveKeys(password, DEMO_SALT);
  const steps: TraceStep[] = [];
  let start = new Uint8Array(0);
  coreEncrypt(utf8(text), core, (round, step, bytes) => {
    const head = Uint8Array.from(bytes.subarray(0, TRACE_BYTES));
    if (step === null) start = head;
    else steps.push({ round, step, bytes: head });
  });
  return { direction: "encrypt", aes: false, paths: allPaths(core), start, steps };
}

export interface AvalancheResult {
  trials: number;
  /** Share of changed output bits, 0 to 1. */
  average: number;
  min: number;
  max: number;
}

/** Flips each message bit in turn and counts how many core output bits change. */
export async function avalanche(text: string, password: string): Promise<AvalancheResult> {
  const { core } = await deriveKeys(password, DEMO_SALT);
  const message = utf8(text);
  const base = coreEncrypt(message, core);
  const trials = Math.min(message.length * 8, 128);
  const shares = Array.from({ length: trials }, (_, bit) => {
    const flipped = Uint8Array.from(message);
    flipped[bit >> 3] ^= 1 << (bit & 7);
    let changed = 0;
    coreEncrypt(flipped, core).forEach((b, i) => {
      for (let x = b ^ base[i]; x; x &= x - 1) changed++;
    });
    return changed / (base.length * 8);
  });
  return {
    trials,
    average: shares.reduce((a, b) => a + b, 0) / trials,
    min: Math.min(...shares),
    max: Math.max(...shares),
  };
}
