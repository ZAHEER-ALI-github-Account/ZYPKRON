"use client";

import { useRef } from "react";
import { currentMoment, useStage } from "@/components/three/stage-store";
import { TINT, type RobotLight, type Tint } from "./renderer";
import { RobotCanvas, type Frame } from "./robot-canvas";

const toward = (value: number, goal: number, speed: number, dt: number) => value + (goal - value) * (1 - Math.exp(-speed * dt));

function toneTo(light: RobotLight, goal: Tint, dt: number) {
  light.tint = light.tint.map((v, i) => toward(v, goal[i], 7, dt)) as Tint;
}

/** The robot beside the tool. Its lamps show what is really happening. */
export function RobotSide() {
  const memory = useRef({ step: -1, hit: 0, state: "", since: 0 });
  function onFrame({ light, now, dt }: Frame) {
    const m = memory.current;
    const { robot } = useStage.getState();
    if (robot !== m.state) Object.assign(m, { state: robot, since: now });
    const age = now - m.since;
    const moment = currentMoment();
    const step = moment?.beat.index ?? -1;
    // One pulse of the core for every real cipher step.
    if (step !== m.step && step >= 0) m.hit = 1;
    m.step = step;
    m.hit *= Math.exp(-6 * dt);
    const busy = robot === "encrypting" || robot === "decrypting";
    const calm = robot === "unlocked" ? Math.sin(Math.min(1, age / 1.8) * Math.PI) : 0;
    // Two slow pulses, well below the flashing limit.
    const denied = robot === "denied" && age < 2.4 ? 0.5 - 0.5 * Math.cos((age / 1.2) * Math.PI * 2) : 0;
    const blue = robot === "decrypting" || (robot === "unlocked" && age < 1.6);
    toneTo(light, robot === "denied" ? TINT.red : blue ? TINT.blue : TINT.orange, dt);
    light.light = toward(light.light, 1, 2.5, dt);
    light.eyes = toward(light.eyes, 1 + (busy ? 0.35 : 0) + calm * 0.7 + denied * 0.7, 8, dt);
    light.lines = toward(light.lines, 1 + (busy ? 0.6 : 0) + calm * 0.8, 8, dt);
    light.core = 1 + m.hit * 1.4 + calm * 1.2 + denied * 0.9;
  }
  return (
    <div className="robot-side">
      <RobotCanvas onFrame={onFrame} />
    </div>
  );
}
