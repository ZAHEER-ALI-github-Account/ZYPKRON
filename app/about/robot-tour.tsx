"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useSample, useSampleTrace } from "@/components/home/sample";
import styles from "@/components/pages/pages.module.css";
import { RobotCrop } from "@/components/pages/robot-crop";
import type { RobotLight } from "@/components/robot/renderer";
import { RobotCanvas, type Frame } from "@/components/robot/robot-canvas";
import { useMedia } from "@/components/ui/use-media";
import { ChainExhibit, KeysExhibit, LayersExhibit, MessageExhibit, PathExhibit, SealExhibit } from "./exhibits";

interface Shot {
  /** Centre of the detail and its width, as shares of the picture, from the top left. */
  x: number;
  y: number;
  width: number;
}

const WHOLE: Shot = { x: 0.5, y: 0.41, width: 0.86 };

const STEPS = [
  {
    part: "Eyes",
    alt: "The glowing eyes of ZPK-12 under its white visor",
    shot: { x: 0.505, y: 0.265, width: 0.29 },
    title: "The password becomes keys",
    body: "The eyes read your password. A random 16-byte salt is mixed in, so the same password never gives the same keys twice. PBKDF2 then repeats its work 600,000 times to make every guess slow.",
    Exhibit: KeysExhibit,
  },
  {
    part: "Neck cables",
    alt: "Black cables between the helmet and the chest",
    shot: { x: 0.5, y: 0.405, width: 0.3 },
    title: "The message becomes bytes",
    body: "Text turns into UTF-8 bytes, so Urdu and emoji work too. Filler bytes complete the last group of 16. Each one says how many were added, so they can be removed later.",
    Exhibit: MessageExhibit,
  },
  {
    part: "Core rings",
    alt: "The hexagonal chest core with its glowing rings",
    shot: { x: 0.5022, y: 0.584, width: 0.33 },
    title: "Every round starts with a chain",
    body: "Four rings stand for four rounds. Each round begins with chain addition from the VIC cipher: every byte is added to its neighbour, forwards and then backwards. One small change reaches the whole message.",
    Exhibit: ChainExhibit,
  },
  {
    part: "Core nodes",
    alt: "The bright centre of the chest core",
    shot: { x: 0.5022, y: 0.584, width: 0.2 },
    title: "The key draws a path",
    body: "Inside the core are six nodes, one for each cipher part. The key picks one of 336 paths, and a path visits every node once. The next round gets a new path.",
    Exhibit: PathExhibit,
  },
  {
    part: "Chest armour",
    alt: "White chest armour with thin orange lines",
    shot: { x: 0.36, y: 0.6, width: 0.3 },
    title: "Two more layers close around it",
    body: "The result is combined with a keystream made from the key. If the AES switch is on, AES-256-GCM then encrypts all of it again with its own key. This is the layer that experts have reviewed.",
    Exhibit: LayersExhibit,
  },
  {
    part: "Shoulder armour",
    alt: "Layered white armour plates on the shoulder",
    shot: { x: 0.775, y: 0.47, width: 0.32 },
    title: "The seal goes on last",
    body: "HMAC-SHA-256 signs the header and the body with a third key. Decryption checks this seal before it does anything else. If one character is different, nothing opens.",
    Exhibit: SealExhibit,
  },
] as const;

const SHOTS: Shot[] = [WHOLE, ...STEPS.map((s) => s.shot)];
/** Which half of the screen shows the robot: 1 for the right and 0 for the left. */
const SIDE = SHOTS.map((_, i) => (i < 2 || i % 2 ? 1 : 0));

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

/** Points the camera at a place between two details. `p` counts the stops from 0. */
function aim(light: RobotLight, W: number, H: number, p: number) {
  const i = Math.min(SHOTS.length - 2, Math.floor(p));
  // The camera rests at a detail and travels between two of them.
  const k = smooth((p - i - 0.22) / 0.56);
  const [a, b] = [SHOTS[i], SHOTS[i + 1]];
  const scale = (s: Shot) => Math.min(W * 0.56, H * 0.98) / s.width;
  // Sizes change by equal factors, which looks like steady movement.
  const size = scale(a) * (scale(b) / scale(a)) ** k;
  const x = W * mix(mix(0.27, 0.73, SIDE[i]), mix(0.27, 0.73, SIDE[i + 1]), k);
  const y = H * 0.52;
  light.view = [mix(a.x, b.x, k) - x / size, 1 - mix(a.y, b.y, k) - (H - y) / size, W / size, H / size];
  light.sway = Math.min(1, (scale(WHOLE) / size) ** 0.75);
}

/** The six steps. One camera moves over the robot. On phones, with reduced motion or without WebGL, every step has a still picture. */
export function RobotTour({ children }: { children: React.ReactNode }) {
  // Its bytes are first needed at step 3. Until step 2 is near, the page and its buttons go first.
  const [early, near] = useInView<HTMLLIElement>("50% 0px");
  useSampleTrace(near);
  const { trace, password } = useSample();
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const [failed, setFailed] = useState(false);
  const box = useRef<HTMLElement>(null);
  const place = useRef(-1);
  const phone = useMedia("(max-width: 900px)");
  const still = reduced || failed || phone;

  useEffect(() => {
    place.current = -1;
  }, [still]);

  function onFrame({ light, now, dt }: Frame) {
    const el = box.current;
    if (!el) return;
    // The stop in the middle of the window, with its fraction.
    const stops = el.querySelectorAll<HTMLElement>("[data-stop]");
    const middle = innerHeight / 2;
    let goal = 0;
    stops.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      if (r.top <= middle) goal = i + Math.min(1, (middle - r.top) / r.height) - 0.5;
    });
    goal = Math.min(stops.length - 1, Math.max(0, goal));
    const p = (place.current = place.current < 0 ? goal : mix(place.current, goal, 1 - Math.exp(-6 * dt)));
    aim(light, el.clientWidth, innerHeight, p);
    const near = (i: number) => smooth(1.1 - Math.abs(p - i));
    const beat = 0.5 + 0.5 * Math.sin(now * 1.6);
    light.light = 1;
    light.eyes = 1 + near(1) * (0.35 + beat * 0.4);
    light.core = 1 + near(3) * beat * 0.5 + near(4) * (0.25 + beat * 0.5);
    light.lines = 1 + (near(5) + near(6)) * (0.4 + beat * 0.4);
  }

  // The pictures are always in the page. The styles show them where the camera does not run.
  return (
    <section ref={box} className={styles.tour} data-still={still || undefined} aria-label="The six steps">
      {!still && (
        <div className={styles.tourView}>
          <RobotCanvas closeUp kind="robot" onFrame={onFrame} onReady={(ok) => !ok && setFailed(true)} />
        </div>
      )}
      <div data-stop className={styles.opening}>
        <div>{children}</div>
        <RobotCrop {...WHOLE} alt="ZPK-12, a white armoured robot with glowing orange eyes" />
      </div>
      <ol>
        {STEPS.map(({ part, alt, shot, title, body, Exhibit }, i) => (
          <li key={part} ref={i === 1 ? early : undefined} data-stop className={styles.stop} data-side={SIDE[i + 1] ? undefined : "right"}>
            <div>
              <span className={styles.part}>
                {i + 1}. {part}
              </span>
              <h2 className="title-xl">{title}</h2>
              <p>{body}</p>
              <div className={styles.exhibit}>
                <Exhibit trace={trace} password={password} />
              </div>
            </div>
            <RobotCrop {...shot} alt={alt} />
          </li>
        ))}
      </ol>
    </section>
  );
}
