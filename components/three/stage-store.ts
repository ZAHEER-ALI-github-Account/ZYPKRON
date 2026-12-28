import { create } from "zustand";
import { joinAt, momentAt, waitingSequence, type Moment, type Sequence } from "@/lib/sequence";
import type { Path } from "@/lib/graphlock/graph";
import type { StepId } from "@/lib/graphlock/trace";

export type RobotState = "idle" | "listening" | "encrypting" | "locked" | "decrypting" | "unlocked" | "denied";

interface StageStore {
  /** True once the first 3D frame is on screen. */
  ready: boolean;
  /** WebGL is missing or crashed. */
  failed: boolean;
  robot: RobotState;
  /** The robot is drawn and can show an animation. */
  robotReady: boolean;
  /** The robot can only be the still picture. */
  robotFailed: boolean;
  /** The running animation. */
  playing: Sequence | null;
  /** The user prefers results without the robot animation. */
  instant: boolean;
  /** On phones, keeps the 3D area in view while the page scrolls. */
  pinned: boolean;
  /** The selected module in the Cipher Lab. */
  cipher: string;
}

/** Interface state only. Messages, passwords and keys never go in here. */
export const useStage = create<StageStore>(() => ({
  ready: false,
  failed: false,
  robot: "idle",
  robotReady: false,
  robotFailed: false,
  playing: null,
  instant: false,
  pinned: false,
  cipher: "caesar",
}));

export interface GraphView {
  /** 0 to 3. */
  round: number;
  path: Path;
  /** A second path to compare with. */
  second?: Path;
  step?: StepId;
}

/** Values that change every frame. They are read in the render loop, so they do not cause React renders. */
export const live = {
  pointer: { x: 0, y: 0 },
  /** The animation that is running, and when it began. `from` is null until the robot is ready. `text` is in memory only until it ends. */
  sequence: null as { data: Sequence; from: number | null; text: string } | null,
  /** Where the chest hexagon is in the window, in CSS pixels. */
  hexagon: { x: 0, y: 0, r: 0 },
  /** Development only: the picture scripts stop the animation at this second. */
  hold: null as number | null,
  graph: null as GraphView | null,
  /** Scenes whose shaders are ready. */
  warm: { graph: false, lab: false },
  /** 3 is the best. Particles are halved below 2. */
  quality: 3,
};

const sequenceTime = () => {
  const from = live.sequence?.from;
  return from == null ? -1 : (live.hold ?? (performance.now() - from) / 1000);
};

/** What the animation shows now, or `ago` seconds earlier. */
export function currentMoment(ago = 0): Moment | null {
  return live.sequence && momentAt(live.sequence.data, sequenceTime() - ago);
}

/** How long a press may wait for a robot that is still loading. */
const PATIENCE = 8000;

let watch: ReturnType<typeof setInterval> | undefined;
let finish: (() => void) | undefined;

/** Ends the animation now. Used by Skip, by a reset and by the end of the animation itself. */
export function stopSequence() {
  clearInterval(watch);
  live.sequence = null;
  if (useStage.getState().playing) useStage.setState({ playing: null });
  finish?.();
  finish = undefined;
}

/**
 * Starts the animation when the button is pressed, before the result is known.
 * False if the result should appear directly: instant mode, reduced motion or no WebGL.
 */
export function startSequence(mode: "encrypt" | "decrypt", text: string): boolean {
  stopSequence();
  const { instant, robotFailed } = useStage.getState();
  if (instant || robotFailed || matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const data = waitingSequence(mode);
  const pressed = performance.now();
  live.sequence = { data, from: null, text };
  useStage.setState({ playing: data });
  const begin = () => {
    const s = live.sequence;
    if (!s || s.from !== null) return clearInterval(watch);
    const { robotReady, robotFailed } = useStage.getState();
    if (robotReady) {
      s.from = performance.now();
      clearInterval(watch);
    } else if (robotFailed || performance.now() - pressed > PATIENCE) stopSequence();
  };
  watch = setInterval(begin, 30);
  begin();
  return true;
}

/**
 * Goes on with the real sequence once the calculation is done. `cue` runs when the beat `at` begins.
 * Resolves when the animation has ended or was skipped.
 */
export function continueSequence(data: Sequence, cue?: { at: Sequence["beats"][number]["kind"]; run: () => void }): Promise<void> {
  const s = live.sequence;
  if (!s) return Promise.resolve();
  return new Promise((resolve) => {
    finish = resolve;
    clearInterval(watch);
    let joined = false;
    let cued = !cue;
    const cueTime = data.beats.find((b) => b.kind === cue?.at)?.start ?? Infinity;
    const pressed = performance.now();
    watch = setInterval(() => {
      const { robotReady, robotFailed } = useStage.getState();
      if (robotFailed) return stopSequence();
      if (!joined) {
        if (s.from === null) {
          if (robotReady) s.from = performance.now();
          else if (performance.now() - pressed > PATIENCE) return stopSequence();
          else return;
        }
        const now = performance.now();
        s.from = now - joinAt((now - s.from) / 1000) * 1000;
        s.data = data;
        joined = true;
        useStage.setState({ playing: data });
      }
      const time = sequenceTime();
      if (!cued && time >= cueTime) {
        cued = true;
        cue!.run();
      }
      if (time >= data.duration) stopSequence();
    }, 16);
  });
}

/** Lets the screenshot scripts place the camera during development. */
export const studio: {
  view: { position: [number, number, number]; target: [number, number, number]; fov?: number } | null;
  open?: number;
} = { view: null };
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
  Object.assign(window, { zpkStudio: studio, zpkStage: useStage, zpkLive: live });
}
