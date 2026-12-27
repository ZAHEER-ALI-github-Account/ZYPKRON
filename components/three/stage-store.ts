import { create } from "zustand";
import { momentAt, type Moment, type Sequence } from "@/lib/sequence";
import type { Path } from "@/lib/graphlock/graph";
import type { StepId } from "@/lib/graphlock/trace";

export type RobotState = "idle" | "listening" | "encrypting" | "locked" | "decrypting" | "unlocked" | "denied";

interface StageStore {
  /** True once the first 3D frame is on screen. */
  ready: boolean;
  /** WebGL is missing or crashed. */
  failed: boolean;
  robot: RobotState;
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
  playing: null,
  instant: false,
  pinned: false,
  cipher: "caesar",
}));

export interface GraphView {
  path: Path;
  /** A second path to compare with. */
  second?: Path;
  step?: StepId;
}

/** Values that change every frame. They are read in the render loop, so they do not cause React renders. */
export const live = {
  /** Home scroll chapter, 0 to 4. */
  chapter: 0,
  /** How it works: -1 is the opening view, then 0 to 5 for the six parts. */
  part: -1,
  pointer: { x: 0, y: 0 },
  /** The animation that is running, and when it began. `letters` is in memory only until it ends. */
  sequence: null as { data: Sequence; from: number; letters: string[] } | null,
  graph: null as GraphView | null,
  /** 3 is the best. Particles are halved below 2. */
  quality: 3,
};

/** What the animation shows now, or `ago` seconds earlier. */
export function currentMoment(ago = 0): Moment | null {
  const s = live.sequence;
  return s && momentAt(s.data, (performance.now() - s.from) / 1000 - ago);
}

let timer: ReturnType<typeof setTimeout> | undefined;

export function stopSequence() {
  clearTimeout(timer);
  live.sequence = null;
  if (useStage.getState().playing) useStage.setState({ playing: null });
}

/** Starts an animation unless 3D is off, instant mode is on or the user prefers reduced motion. */
export function playSequence(data: Sequence, text = ""): boolean {
  stopSequence();
  const { ready, failed, instant } = useStage.getState();
  if (!ready || failed || instant || matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  const letters = Array.from(new Intl.Segmenter().segment(text.slice(0, 400)), (s) => s.segment).filter((c) => c.trim());
  live.sequence = { data, from: performance.now(), letters: letters.slice(0, 48) };
  useStage.setState({ playing: data });
  timer = setTimeout(stopSequence, data.duration * 1000);
  return true;
}

/** Lets the screenshot scripts place the camera during development. */
export const studio: {
  view: { position: [number, number, number]; target: [number, number, number]; fov?: number } | null;
  open?: number;
} = { view: null };
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
  Object.assign(window, { zpkStudio: studio, zpkStage: useStage, zpkLive: live });
}
