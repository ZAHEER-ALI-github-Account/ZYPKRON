"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import type { ChestDrive, DrawCore } from "@/components/robot/chest-core";
import type { RobotLight } from "@/components/robot/renderer";
import { RobotCanvas, type Frame } from "@/components/robot/robot-canvas";
import { useMedia } from "@/components/ui/use-media";
import type { Trace } from "@/lib/graphlock/trace";
import type { Moment } from "@/lib/sequence";
import styles from "./home.module.css";
import { useInView, useSample } from "./sample";
import { GraphStep, PasswordStep, RoundsStep, SealStep } from "./steps";

const ChestCore = dynamic(() => import("@/components/robot/chest-core"), { ssr: false });

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ease = (a: number, b: number, x: number) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** Scroll positions, 0 to 1, where the four texts change. */
const TURNS = [0.22, 0.5, 0.74];

/** The height of the page header on phones. */
const HEADER = 84;

/** Places the camera. `near` goes from the whole robot, 0, to the hexagon, 1. On phones it uses the room above the text. */
function aim(light: RobotLight, W: number, H: number, near: number, textTop: number) {
  const phone = W < 900;
  const far = phone ? Math.min((textTop - HEADER) * 1.75, W * 1.4) : H * 1.02;
  const close = Math.min((phone ? (textTop - HEADER) * 0.96 : H * 0.62) / 0.115, (W * (phone ? 0.74 : 0.4)) / 0.112);
  const size = far * (close / far) ** near;
  const x = W * (phone ? 0.5 : 0.69);
  const y = phone ? HEADER + (textTop - HEADER) * (0.9 - near * 0.4) : H * (0.66 - near * 0.13);
  light.view = [0.5022 - x / size, 0.4165 - (H - y) / size, W / size, H / size];
  // Up close, the same turn would move the picture too far.
  light.sway = (far / size) ** 0.75;
  return Math.round(close);
}

/** One step of the real trace, at a calm speed. */
function walk(trace: Trace, from: number, to: number, seconds: number, time: number): Moment {
  const place = (((time / seconds) % (to - from)) + (to - from)) % (to - from);
  const index = from + Math.floor(place);
  return {
    beat: { kind: "step", start: 0, duration: seconds, index },
    k: place % 1,
    step: trace.steps[index],
    previous: index > from ? trace.steps[index - 1] : null,
    open: 1,
    shell: 0,
  };
}

/** Section 3: scrolling moves the camera to the chest, opens it, shows the real path and closes it again. */
export function ChestSection() {
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const [section, near] = useInView<HTMLElement>("80% 0px");
  const [failed, setFailed] = useState(false);
  const [chapter, setChapter] = useState(0);
  const [step, setStep] = useState(-1);
  /** Width of the robot picture when the camera is nearest. */
  const [size, setSize] = useState(0);
  const trace = useSample((s) => s.trace);
  const text = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const core = useRef<DrawCore | null>(null);
  const motion = useRef({ p: -1, step: -1, chapter: 0, since: 0, hit: 0, warm: 0 });
  const drive = useRef<ChestDrive>({
    pose: { open: 0, spread: 0, shell: 0, pulse: 1 },
    // A little redder than the lamps, because strong 3D light shifts towards yellow.
    tint: [1, 0.41, 0.06],
    moment: () => null,
  });
  const still = reduced || failed;

  function onFrame({ light, now, dt }: Frame) {
    const el = section.current;
    if (!el) return;
    const m = motion.current;
    const box = el.getBoundingClientRect();
    const goal = clamp(-box.top / (box.height - innerHeight));
    // The camera is heavy: it follows the scroll with a short delay.
    m.p = m.p < 0 ? goal : m.p + (goal - m.p) * (1 - Math.exp(-7 * dt));
    const p = m.p;
    const largest = aim(light, el.clientWidth, innerHeight, ease(0.1, 0.3, p) * (1 - ease(0.88, 0.99, p)), text.current?.offsetTop ?? 0);
    if (largest !== size) setSize(largest);
    light.slide = ease(0.25, 0.4, p) * (1 - ease(0.81, 0.91, p));

    const now4 = TURNS.filter((t) => p > t).length;
    if (now4 !== m.chapter) {
      Object.assign(m, { chapter: now4, since: now });
      setChapter(now4);
    }
    const { trace } = useSample.getState();
    const { pose } = drive.current;
    const age = now - m.since;
    const moment = (ago = 0): Moment | null => {
      if (!trace || light.slide < 0.6) return null;
      if (m.chapter === 1) return walk(trace, 0, 7, 0.85, age - ago * 2.2);
      if (m.chapter === 2) return walk(trace, 0, trace.steps.length, 0.3, age - ago * 1.1);
      return null;
    };
    drive.current.moment = moment;
    const running = moment();
    const index = running?.beat.index ?? -1;
    if (index !== m.step) {
      m.step = index;
      if (index >= 0) m.hit = 1;
      setStep(index);
    }
    m.hit *= Math.exp(-5 * dt);
    pose.open = ease(0.3, 0.44, p) * (1 - ease(0.8, 0.88, p));
    pose.spread = 0.42 * ease(0.32, 0.46, p) * (1 - ease(0.72, 0.78, p));
    pose.shell = ease(0.755, 0.82, p);
    pose.pulse = 0.96 + 0.06 * Math.sin(now * 1.7) + m.hit * 0.12;
    light.light = 1 - 0.28 * light.slide;
    light.lines = 1 + 0.5 * light.slide;
    light.eyes = 1 + 0.5 * (1 - ease(0.05, 0.2, p));
    light.core = 1 + 0.4 * Math.sin(now * 1.7) * (1 - light.slide) * ease(0.1, 0.3, p);
  }

  function onDrawn({ light, now }: Frame) {
    // When the chest is shut, the last picture of the core must not show behind the robot.
    if (layer.current) layer.current.style.visibility = light.slide > 0 ? "visible" : "hidden";
    if (!core.current) return;
    // The first pictures take longest, so they are drawn before anyone can see them.
    if (light.slide > 0 || motion.current.warm++ < 4) core.current(light, section.current?.clientWidth ?? innerWidth, now);
  }

  const texts = [PasswordStep, GraphStep, RoundsStep, SealStep];
  return (
    <section ref={section} className={styles.chest} data-still={still || undefined} data-chapter={chapter} aria-labelledby="how-title">
      <div className={styles.chestView}>
        {near && !still && (
          <>
            <div ref={layer} className={styles.chestLayer} style={{ visibility: "hidden" }}>
              {size > 0 && <ChestCore size={size} drive={drive} onCreated={(draw) => void (core.current = draw)} />}
            </div>
            <RobotCanvas closeUp className={styles.chestLayer} onFrame={onFrame} onDrawn={onDrawn} onReady={(ok) => !ok && setFailed(true)} />
          </>
        )}
        <div className={styles.chestShade} />
        <div ref={text} className={styles.chestText}>
          <h2 id="how-title" className="title-xl">
            How it works
          </h2>
          <ol>
            {texts.map((Step, i) => (
              <li key={i} data-on={i === chapter || undefined}>
                <Step on={!still && i === chapter} trace={trace} step={step} />
              </li>
            ))}
          </ol>
          <div className={styles.chestBar} aria-hidden="true">
            {texts.map((_, i) => (
              <span key={i} data-on={i <= chapter || undefined} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
