"use client";

import { useEffect, useRef } from "react";
import { currentMoment, live, useStage } from "@/components/three/stage-store";
import type { ChestDrive } from "./chest-core";
import { ChestRobot } from "./chest-robot";
import { HEX_CENTRE, hexNow, TINT, type RobotLight, type Tint } from "./renderer";
import type { Frame } from "./robot-canvas";

const toward = (value: number, goal: number, speed: number, dt: number) => value + (goal - value) * (1 - Math.exp(-speed * dt));
const mix = (from: Tint, to: Tint, speed: number, dt: number) => from.map((v, i) => toward(v, to[i], speed, dt)) as Tint;
const smooth = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

/** The colours of the 3D core. A little stronger than the lamps, because bright 3D light shifts towards white. */
const CORE_TINT: Record<keyof typeof TINT, Tint> = { orange: [1, 0.41, 0.06], blue: [0.16, 0.6, 1], red: [1, 0.09, 0.07] };

/** Places the camera. At 0 it is the usual view beside the tool, and at 1 the hexagon fills the free space. */
function aim(light: RobotLight, W: number, H: number, near: number) {
  const beside = innerWidth >= 1024;
  const far = beside ? Math.min(H * 1.08, 1040) : Math.max(W, innerHeight * 0.6);
  const close = Math.min((H * (beside ? 0.56 : 0.84)) / 0.115, (W * (beside ? 0.31 : 0.74)) / 0.112);
  const size = far * (close / far) ** near;
  const x = W * (beside ? 0.77 + near * 0.005 : 0.5);
  const fromFeet = beside ? H * 1.17 - far * HEX_CENTRE[1] : H * -0.02 + far * (1 - HEX_CENTRE[1]);
  const y = fromFeet + (H * (beside ? 0.47 : 0.46) - fromFeet) * near;
  light.view = [HEX_CENTRE[0] - x / size, HEX_CENTRE[1] - (H - y) / size, W / size, H / size];
  // Up close, the same turn would move the picture too far.
  light.sway = (far / size) ** 0.75;
  return { size, close: Math.round(close) };
}

/** The robot of the Encrypt page. Its chest shows the real trace while a message is locked or opened. */
export function CipherRobot() {
  const box = useRef<HTMLDivElement>(null);
  const drive = useRef<ChestDrive>({ pose: { open: 0, spread: 0, shell: 0, pulse: 1 }, tint: CORE_TINT.orange, moment: currentMoment });
  const memory = useRef({ step: -1, hit: 0, state: "", since: 0, redAt: -100, red: false, shutAt: -100 });

  useEffect(() => () => useStage.setState({ robotReady: false, robotFailed: false }), []);

  function onFrame({ light, now, dt }: Frame) {
    const el = box.current;
    if (!el) return;
    const m = memory.current;
    const { robot } = useStage.getState();
    if (robot !== m.state) Object.assign(m, { state: robot, since: now });
    const moment = currentMoment();
    const kind = moment?.beat.kind ?? "";
    // The moment the plates met: the whole robot takes the blow.
    if (moment && (kind === "return" || kind === "emerge" || kind === "hold")) m.shutAt = now - moment.k * moment.beat.duration;
    const step = moment?.beat.index ?? -1;
    // One pulse of the core for every real cipher step.
    if (step !== m.step && step >= 0) m.hit = 1;
    m.step = step;
    m.hit *= Math.exp(-6 * dt);

    const red = moment ? kind === "slam" || kind === "hold" : robot === "denied";
    if (red && !m.red) m.redAt = now;
    m.red = red;
    const age = now - m.since;
    const blue = robot === "decrypting" || (robot === "unlocked" && age < 1.6);
    const tone = red ? "red" : blue ? "blue" : "orange";
    light.tint = mix(light.tint, TINT[tone], red ? 16 : 7, dt);
    drive.current.tint = mix(drive.current.tint, CORE_TINT[tone], red ? 16 : 7, dt);

    const busy = robot === "encrypting" || robot === "decrypting";
    const calm = robot === "unlocked" ? Math.sin(Math.min(1, age / 1.8) * Math.PI) : 0;
    // Two slow pulses, well below the flashing limit.
    const redAge = now - m.redAt;
    const alarm = red && redAge < 2 ? 0.5 - 0.5 * Math.cos(redAge * Math.PI * 2) : 0;
    const shut = now - m.shutAt;
    const flash = kind === "hold" ? 0 : Math.min(1, shut / 0.05) * Math.exp(-2.2 * shut) * 2.4;
    const reading = kind === "lift" ? moment!.k : 0;

    const rect = el.getBoundingClientRect();
    const near = moment?.near ?? 0;
    const { size, close } = aim(light, rect.width, rect.height, near);
    const blow = Math.exp(-9 * shut) * Math.sin(shut * 46) * (rect.height * 0.012);
    light.view[1] += blow / size;
    light.slide = moment?.open ?? 0;

    light.light = toward(light.light, 1 - 0.28 * light.slide, 4, dt);
    light.eyes = toward(light.eyes, 1 + (busy ? 0.35 : 0) + calm * 0.7 + alarm * 0.8, 8, dt);
    light.lines = toward(light.lines, 1 + (busy ? 0.6 : 0) + calm * 0.8, 8, dt);
    light.core = 1 + m.hit * 1.4 + calm * 1.2 + alarm * 0.9 + reading * 0.9;
    // The flash is added for this frame only. The slow values above must not learn it.
    const eyes = light.eyes;
    light.eyes += flash;
    queueMicrotask(() => (light.eyes = eyes));

    const { pose } = drive.current;
    pose.open = light.slide;
    pose.shell = moment?.shell ?? 0;
    pose.spread = 0.42 * smooth((light.slide - 0.55) / 0.45) * (1 - smooth(pose.shell * 2));
    pose.pulse = 0.96 + 0.05 * Math.sin(now * 1.7) + m.hit * 0.12;

    const [hx, hy] = hexNow(light);
    live.hexagon = {
      x: rect.left + (hx - light.view[0]) * size,
      y: rect.top + (light.view[1] + light.view[3] - hy) * size,
      r: 0.045 * size,
    };
    return close;
  }

  return (
    <div ref={box} className="robot-side">
      <ChestRobot
        kind="robot"
        className="robot-fill"
        drive={drive}
        onFrame={onFrame}
        onReady={(ok) => useStage.setState({ robotReady: ok, robotFailed: !ok })}
        // A message never waits for a robot that is away.
        onLost={() => useStage.setState({ robotReady: false, robotFailed: true })}
      />
    </div>
  );
}
