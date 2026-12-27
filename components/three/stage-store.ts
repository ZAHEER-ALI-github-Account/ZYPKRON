import { create } from "zustand";

export type RobotState = "idle" | "listening" | "encrypting" | "locked" | "decrypting" | "unlocked" | "denied";

interface StageStore {
  /** True once the first 3D frame is on screen. */
  ready: boolean;
  /** WebGL is missing or crashed. */
  failed: boolean;
  robot: RobotState;
  setReady: () => void;
  setFailed: () => void;
  setRobot: (robot: RobotState) => void;
}

/** Interface state only. Messages, passwords and keys never go in here. */
export const useStage = create<StageStore>((set) => ({
  ready: false,
  failed: false,
  robot: "idle",
  setReady: () => set({ ready: true }),
  setFailed: () => set({ failed: true }),
  setRobot: (robot) => set({ robot }),
}));

/** Values that change every frame. They are read in the render loop, so they do not cause React renders. */
export const live = {
  /** Home scroll chapter, 0 to 4. */
  chapter: 0,
  /** About scroll, 0 (assembled) to 1 (separated). */
  explode: 0,
  pointer: { x: 0, y: 0 },
};

/** Lets the screenshot script place the camera during development. */
export const studio: { view: { position: [number, number, number]; target: [number, number, number]; fov?: number } | null; open?: number } = {
  view: null,
};
if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
  Object.assign(window, { zpkStudio: studio, zpkStage: useStage, zpkLive: live });
}
