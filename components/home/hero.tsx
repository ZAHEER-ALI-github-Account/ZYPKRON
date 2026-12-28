"use client";

import { useEffect, useRef, useState } from "react";
import { opening } from "@/components/robot/renderer";
import { RobotCanvas, type Frame } from "@/components/robot/robot-canvas";
import { ButtonLink } from "@/components/ui/button";
import { useMedia } from "@/components/ui/use-media";
import { CIPHERS } from "@/lib/ciphers";
import { NODES, PATHS, ROUNDS } from "@/lib/graphlock/graph";
import styles from "./hero.module.css";
import { NAME, setSamplePassword, useSample, useSampleTrace } from "./sample";

const SEEN = "zpk-intro-seen";
/** Seconds into the opening when the text comes in. */
const TEXT_AT = 3.3;

/** `text`: the page text shows by itself while the robot loads. */
type Phase = "text" | "intro" | "ready";

export function Hero() {
  const [phase, setPhase] = useState<Phase>("text");
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const motion = useRef({ from: -Infinity, done: false, hit: 0, started: false });

  function finish() {
    motion.current.from = -Infinity;
    setPlaying(false);
    setPhase("ready");
  }
  function play() {
    Object.assign(motion.current, { from: performance.now() / 1000, done: false });
    setPlaying(true);
    setPhase("intro");
  }

  useSampleTrace();
  useEffect(() => {
    // Used by the picture scripts only.
    const seek = (e: Event) => setPhase((e as CustomEvent<number>).detail > TEXT_AT ? "ready" : "intro");
    addEventListener("zpk-seek", seek);
    return () => removeEventListener("zpk-seek", seek);
  }, []);

  function onReady(live: boolean) {
    // A robot that comes back after a WebGL crash starts dark again.
    motion.current.done = false;
    if (!live || reduced || sessionStorage.getItem(SEEN)) return finish();
    sessionStorage.setItem(SEEN, "1");
    const textShows = copy.current !== null && Number(getComputedStyle(copy.current).opacity) > 0.05;
    play();
    // Text that someone may be reading is not taken away again.
    if (textShows) setPhase("ready");
  }

  function onFrame({ light, now }: Frame) {
    const m = motion.current;
    const T = now - m.from;
    if (!m.done) {
      m.done = opening(light, T);
      if (T > TEXT_AT && phase === "intro") setPhase("ready");
      if (m.done && playing) setPlaying(false);
    } else light.eyes += (1 - light.eyes) * 0.05;
    m.hit *= 0.93;
    if (m.done) light.core = 1 + m.hit * 1.4;
  }

  return (
    <section ref={root} className={styles.hero} data-phase={phase} aria-labelledby="hero-title">
      <link rel="preload" as="fetch" crossOrigin="anonymous" href="/robot/robot.webp" media="(min-width: 900px)" fetchPriority="high" />
      <link rel="preload" as="fetch" crossOrigin="anonymous" href="/robot/robot-1024.webp" media="(max-width: 899.98px)" fetchPriority="high" />
      <RobotCanvas className={styles.robot} onFrame={onFrame} onReady={onReady} />
      <div className={styles.shade} />
      <div ref={copy} className={`${styles.copy} ${styles.ui}`}>
        <h1 id="hero-title" className={styles.title} data-line="">
          Your password draws the <span>path.</span>
        </h1>
        <p>
          GraphLock sends your message through six cipher parts. The order is chosen by your password, and it changes in
          every round.
        </p>
        <div className={styles.row}>
          <ButtonLink href="/app" look="primary">
            Encrypt a message
          </ButtonLink>
          <ButtonLink href="/visualize">See the graph</ButtonLink>
        </div>
      </div>
      <SamplePath active={phase === "ready"} instant={reduced} onNode={() => (motion.current.hit = 1)} />
      <div className={`${styles.facts} ${styles.ui}`}>
        <span>
          <b>{CIPHERS.length}</b>ciphers
        </span>
        <span>
          <b>{NODES.length}</b>graph nodes
        </span>
        <span>
          <b>{ROUNDS}</b>rounds
        </span>
        <span>
          <b>{PATHS.length}</b>paths per round
        </span>
        {!reduced && (
          <button type="button" className={styles.link} onClick={play}>
            Replay intro
          </button>
        )}
      </div>
      {playing && phase === "intro" && (
        <button type="button" className={`${styles.link} ${styles.skip}`} onClick={finish}>
          Skip intro
        </button>
      )}
    </section>
  );
}

/** The real first-round path of the sample password, from lib/graphlock with the public demo salt. */
function SamplePath({ active, instant, onNode }: { active: boolean; instant: boolean; onNode: () => void }) {
  const password = useSample((s) => s.password);
  const path = useSample((s) => s.trace?.paths[0]);
  const [run, setRun] = useState({ path, lit: 0 });
  if (run.path !== path) setRun({ path, lit: 0 });
  const total = path?.length ?? 0;
  const lit = instant ? total : run.lit;

  useEffect(() => {
    if (!active || lit >= total) return;
    const timer = setTimeout(() => {
      setRun((r) => ({ ...r, lit: r.lit + 1 }));
      onNode();
    }, 190);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `onNode` changes on every render
  }, [active, path, total, lit]);

  return (
    <div className={`${styles.path} ${styles.ui}`}>
      <label htmlFor="sample-password">Try a sample password</label>
      <input
        id="sample-password"
        value={password}
        autoComplete="off"
        spellCheck={false}
        maxLength={40}
        onChange={(e) => setSamplePassword(e.target.value)}
      />
      <ol aria-label="Path in round 1">
        {path?.map((node, i) => (
          <li key={i} data-on={i < lit || undefined}>
            <b aria-hidden="true">{node}</b>
            {NAME[node]}
          </li>
        ))}
      </ol>
      <span role="status" className="sr-only">
        {path && lit === total && `Path: ${path.map((n) => NAME[n]).join(", ")}`}
      </span>
    </div>
  );
}
