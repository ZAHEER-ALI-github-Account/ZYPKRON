/**
 * The timing of the robot animations. It has no 3D code: the robot asks where the animation is
 * at a moment in time, and every encryption step comes from the real trace, in its real order.
 */
import type { Trace, TraceStep } from "./graphlock/trace";
import { STEP_INFO } from "./steps";

export type BeatKind = "lift" | "open" | "step" | "shell" | "lock" | "emerge" | "probe" | "seal" | "slam" | "hold";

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

const SECONDS = { VIC: 0.16, node: 0.1, VERNAM: 0.55 };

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

/** The animation for a finished encryption or decryption. */
export function sequenceFor(trace: Trace): Sequence {
  const shell: [BeatKind, number][] = trace.aes ? [["shell", 0.45]] : [];
  return trace.direction === "encrypt"
    ? build("encrypt", trace, [["lift", 1.1], ["open", 0.5], ...stepPlan(trace), ...shell, ["lock", 0.45]])
    : build("decrypt", trace, [["open", 0.5], ...shell, ...stepPlan(trace), ["emerge", 1.1], ["lock", 0.45]]);
}

/** A failed seal check. There is no trace, because nothing was decrypted. */
export const deniedSequence = (): Sequence =>
  build("denied", null, [["probe", 0.5], ["seal", 0.35], ["slam", 0.25], ["hold", 1.1]]);

export interface Moment {
  beat: Beat;
  /** Progress inside the beat, 0 to 1. */
  k: number;
  step: TraceStep | null;
  /** The step before this one, so energy can travel between them. */
  previous: TraceStep | null;
  /** Chest doors, 0 closed to 1 open. */
  open: number;
  /** AES shell, 0 away to 1 closed. */
  shell: number;
}

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Where the animation is after `time` seconds, or null once it has ended. */
export function momentAt({ mode, trace, beats, duration }: Sequence, time: number): Moment | null {
  if (time < 0 || time >= duration) return null;
  const beat = beats.findLast((b) => b.start <= time)!;
  const k = (time - beat.start) / beat.duration;
  const during = (kind: BeatKind) => {
    const b = beats.find((x) => x.kind === kind);
    return b ? smooth(Math.min(1, Math.max(0, (time - b.start) / b.duration))) : 0;
  };
  const step = beat.index === undefined ? null : trace!.steps[beat.index];
  return {
    beat,
    k,
    step,
    previous: beat.index ? trace!.steps[beat.index - 1] : null,
    open: mode === "denied" ? 0.55 * during("probe") * (1 - during("slam")) : during("open") * (1 - during("lock")),
    shell:
      mode === "denied"
        ? during("seal")
        : mode === "encrypt"
          ? during("shell")
          : trace!.aes
            ? 1 - during("shell")
            : 0,
  };
}

const LABEL: Record<Exclude<BeatKind, "step">, string> = {
  lift: "Reading the message",
  open: "Opening the core",
  shell: "AES-256-GCM",
  lock: "Closing the armour",
  emerge: "Message restored",
  probe: "Checking the seal",
  seal: "Sealing the core",
  slam: "Access denied",
  hold: "Access denied",
};

export function momentLabel({ beat, step }: Moment): string {
  if (!step) return LABEL[beat.kind as keyof typeof LABEL];
  const info = STEP_INFO[step.step];
  if (step.step === "VERNAM") return `${info.name}, ${info.source}`;
  return `Round ${step.round + 1}, ${step.step}: ${info.name}`;
}
