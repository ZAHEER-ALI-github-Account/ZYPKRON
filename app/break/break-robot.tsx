"use client";

import { useRef } from "react";
import { TINT } from "@/components/robot/renderer";
import { RobotCanvas, type Frame } from "@/components/robot/robot-canvas";
import styles from "./break.module.css";

export type Mood = "calm" | "attack" | "held";

const toward = (value: number, goal: number, dt: number, speed = 6) => value + (goal - value) * (1 - Math.exp(-speed * dt));

/** Red while it attacks and after a cipher fell. Orange before, and when GraphLock held. */
export function BreakRobot({ mood }: { mood: Mood }) {
  const memory = useRef({ mood: "calm" as Mood, since: -100 });

  function onFrame({ light, now, dt }: Frame) {
    const m = memory.current;
    if (m.mood !== mood) Object.assign(m, { mood, since: now });
    const goal = TINT[mood === "attack" ? "red" : "orange"];
    light.tint = light.tint.map((v, i) => toward(v, goal[i], dt, 9)) as typeof light.tint;
    // One slow swell after a change, and then steady light. Nothing flashes.
    const age = now - m.since;
    const swell = mood !== "calm" && age < 1.6 ? Math.sin((age / 1.6) * Math.PI) : 0;
    const on = mood === "calm" ? 1 : 1.25;
    light.light = toward(light.light, mood === "attack" ? 0.8 : 1, dt);
    light.lines = toward(light.lines, on + swell * 0.6, dt);
    light.core = toward(light.core, on + swell, dt);
    light.eyes = toward(light.eyes, on + swell * 0.8, dt);
  }

  return (
    <div className={`robot-side ${styles.robot}`} data-mood={mood}>
      <RobotCanvas onFrame={onFrame} />
    </div>
  );
}
