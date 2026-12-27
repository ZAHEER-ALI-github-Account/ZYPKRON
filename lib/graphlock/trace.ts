import type { NodeId, Path } from "./graph";

export type StepId = NodeId | "VIC" | "VERNAM";

export interface TraceStep {
  /** 0 to 3 for the rounds. The Vernam step is recorded as round 4. */
  round: number;
  step: StepId;
  /** The first 32 bytes after this step. */
  bytes: Uint8Array;
}

/** Lives in memory only. Never store or send a trace. */
export interface Trace {
  direction: "encrypt" | "decrypt";
  aes: boolean;
  /** The path of each round, always written in encryption order. */
  paths: Path[];
  /** The first 32 bytes before the first step. */
  start: Uint8Array;
  steps: TraceStep[];
}

export const TRACE_BYTES = 32;
