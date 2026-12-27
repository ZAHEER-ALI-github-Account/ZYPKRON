/**
 * The timing of the robot animations. It has no 3D code: the robot asks where the animation is
 * at a moment in time, and every encryption step comes from the real trace, in its real order.
 */
import type { Trace, TraceStep } from "./graphlock/trace";
import { CIPHER_NAME } from "./steps";

export type BeatKind = "lift" | "open" | "step" | "shell" | "lock" | "return" | "emerge" | "probe" | "slam" | "hold";

export interface Beat {
  kind: BeatKind;
  /** Seconds from the beginning. */
  start: number;
  duration: number;
  /** Position in `trace.steps`, for `step` beats. */
  index?: number;
}

export interface Sequence {
  mode: "encrypt" | "decrypt" | "denied";
  trace: Trace | null;
  beats: Beat[];
  duration: number;
}

const SECONDS = { lift: 1.1, VIC: 0.15, node: 0.095, VERNAM: 0.4 };

function build(mode: Sequence["mode"], trace: Trace | null, plan: [BeatKind, number, number?][]): Sequence {
  let start = 0;
  const beats = plan.map(([kind, duration, index]): Beat => {
    const beat = { kind, start, duration, index };
    start += duration;
    return beat;
  });
  return { mode, trace, beats, duration: start };
}

const stepPlan = (trace: Trace) =>
  trace.steps.map((s, i): [BeatKind, number, number] => [
    "step",
    s.step === "VIC" || s.step === "VERNAM" ? SECONDS[s.step] : SECONDS.node,
    i,
  ]);

/**
 * Plays from the moment the button is pressed, while the real calculation runs. There is no trace yet,
 * so it only shows the text going in, and then waits for as long as the calculation needs.
 */
export const waitingSequence = (mode: "encrypt" | "decrypt"): Sequence => ({
  ...build(mode, null, [["lift", SECONDS.lift]]),
  duration: Infinity,
});

/** The animation for a finished encryption or decryption. It begins with the same beat as `waitingSequence`. */
export function sequenceFor(trace: Trace): Sequence {
  const shell: [BeatKind, number][] = trace.aes ? [["shell", 0.4]] : [];
  const steps = stepPlan(trace);
  return trace.direction === "encrypt"
    ? build("encrypt", trace, [["lift", SECONDS.lift], ["open", 0.45], ...steps, ...shell, ["lock", 0.3], ["return", 0.6]])
    : build("decrypt", trace, [["lift", SECONDS.lift], ["open", 0.45], ...shell, ...steps, ["lock", 0.3], ["emerge", 0.95]]);
}

/** A failed seal check. There is no trace, because nothing was decrypted. */
export const deniedSequence = (): Sequence =>
  build("denied", null, [["lift", SECONDS.lift], ["probe", 0.5], ["slam", 0.22], ["hold", 1.9]]);

/** Moves the start so that a finished calculation never makes the animation jump. */
export const joinAt = (waited: number) => Math.min(waited, SECONDS.lift);

export interface Moment {
  beat: Beat;
  /** Progress inside the beat, 0 to 1. */
  k: number;
  step: TraceStep | null;
  /** The step before this one, so energy can travel between them. */
  previous: TraceStep | null;
  /** The camera, 0 for the whole robot to 1 at the hexagon. */
  near: number;
  /** Hexagon plates, 0 closed to 1 open. */
  open: number;
  /** AES shell, 0 away to 1 closed. */
  shell: number;
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Where the animation is after `time` seconds, or null once it has ended. */
export function momentAt({ mode, trace, beats, duration }: Sequence, time: number): Moment | null {
  if (time < 0 || time >= duration) return null;
  const beat = beats.findLast((b) => b.start <= time)!;
  const k = Math.min(1, (time - beat.start) / beat.duration);
  const during = (kind: BeatKind, from = 0, to = 1) => {
    const b = beats.find((x) => x.kind === kind);
    return b ? smooth(Math.min(1, Math.max(0, ((time - b.start) / b.duration - from) / (to - from)))) : 0;
  };
  const step = beat.index === undefined ? null : trace!.steps[beat.index];
  const back = mode === "denied" ? during("hold", 0.45, 0.9) : mode === "encrypt" ? during("return", 0.1) : during("emerge", 0.05, 0.6);
  return {
    beat,
    k,
    step,
    previous: beat.index ? trace!.steps[beat.index - 1] : null,
    near: during("lift", 0.3) * (1 - back),
    open: mode === "denied" ? 0.5 * during("probe") * (1 - during("slam")) : during("open") * (1 - during("lock")),
    shell: mode === "denied" ? 0 : mode === "encrypt" ? during("shell") : trace?.aes ? 1 - during("shell") : 0,
  };
}

const LABEL: Record<Exclude<BeatKind, "step">, string> = {
  lift: "Reading the text",
  open: "Opening the chest",
  shell: "AES-256-GCM",
  lock: "Closing the chest",
  return: "Message locked",
  emerge: "Message restored",
  probe: "Checking the seal",
  slam: "Access denied",
  hold: "Access denied",
};

export function momentLabel({ beat, step }: Moment): string {
  if (!step) return LABEL[beat.kind as keyof typeof LABEL];
  if (step.step === "VERNAM") return CIPHER_NAME.VERNAM;
  return `Round ${step.round + 1}, ${step.step}: ${CIPHER_NAME[step.step]}`;
}
