"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { GraphSvg } from "@/components/graph/graph-svg";
import styles from "@/components/pages/pages.module.css";
import { live, useStage, type GraphView } from "@/components/three/stage-store";
import { Button } from "@/components/ui/button";
import { Segmented, TextInput } from "@/components/ui/field";
import { HexBytes } from "@/components/ui/hex-bytes";
import { Paths } from "@/components/ui/paths";
import { graphLock } from "@/lib/graphlock/client";
import { GraphLockError } from "@/lib/graphlock/errors";
import { ROUNDS } from "@/lib/graphlock/graph";
import type { Trace } from "@/lib/graphlock/trace";
import { CIPHER_NAME, STEP_INFO } from "@/lib/steps";
import { ByteMap } from "./byte-map";

type View = "follow" | "compare";

const VIEWS = [
  { value: "follow", label: "Follow the path" },
  { value: "compare", label: "Compare passwords" },
] as const;
const SPEEDS = [
  { value: 0.5, label: "0.5x" },
  { value: 1, label: "1x" },
  { value: 2, label: "2x" },
] as const;
const ROUND_OPTIONS = Array.from({ length: ROUNDS }, (_, i) => ({ value: i, label: `${i + 1}` }));
const STEP_MS = 1400;

interface Result {
  /** What was calculated, so the same question is not calculated twice. */
  key: string;
  traces: Trace[];
  names: string[];
}

export function GraphExplorer() {
  const [view, setView] = useState<View>("follow");
  const [text, setText] = useState("HELLO");
  const [first, setFirst] = useState("karachi123");
  const [second, setSecond] = useState("karachi124");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [round, setRound] = useState(0);
  const runId = useRef(0);
  const live3D = useStage((s) => s.ready && !s.failed);
  const player = useRef<HTMLElement>(null);

  const trace = result?.traces.length === 1 ? result.traces[0] : null;
  const pair = result?.traces.length === 2 ? result : null;
  const step = trace?.steps[index];
  const shownRound = trace ? Math.min(step!.round, ROUNDS - 1) : round;

  async function calculate(kind: View) {
    const names = kind === "compare" ? [first, second] : [first];
    const key = JSON.stringify([text, names]);
    setIndex(0);
    setPlaying(false);
    setError("");
    if (result?.key === key) return;
    const id = ++runId.current;
    setBusy(true);
    try {
      const traces = await Promise.all(names.map((p) => graphLock("demoTrace", text, p)));
      if (id === runId.current) setResult({ key, traces, names });
    } catch (e) {
      if (id === runId.current) setError(e instanceof GraphLockError ? e.message : "Something went wrong. Please try again.");
    }
    if (id === runId.current) setBusy(false);
  }

  // The page opens with a real example instead of an empty graph, unless someone was faster.
  const open = useEffectEvent(() => {
    if (runId.current === 0) void calculate("follow");
  });
  useEffect(() => {
    const wait = setTimeout(open, 0);
    return () => clearTimeout(wait);
  }, []);

  useGraph3D(
    trace
      ? { round: shownRound, path: trace.paths[shownRound], step: step!.step }
      : pair
        ? { round, path: pair.traces[0].paths[round], second: pair.traces[1].paths[round] }
        : null,
  );
  const drawn = trace?.paths[shownRound] ?? pair?.traces[0].paths[round] ?? [];

  return (
    <>
      <section className={styles.bench}>
        <div className={styles.slot} data-live={live3D || undefined}>
          <GraphSvg
            path={drawn}
            second={pair?.traces[1].paths[round]}
            active={step?.step}
            title={drawn.length ? `Round ${shownRound + 1} path: ${drawn.map((n) => CIPHER_NAME[n]).join(", ")}` : "The six nodes of GraphLock"}
          />
        </div>
        <h1 className="title-xl">See the path a password draws</h1>
        <p className={styles.lead}>
          Six cipher parts, one path through them, and a new path in every round. This page uses one fixed demo salt so that
          results can be compared. <strong>Do not type a real password here.</strong>
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void calculate(view);
          }}
          className="space-y-5"
        >
          <Segmented
            legend="View"
            options={VIEWS}
            value={view}
            onChange={(v) => {
              setView(v);
              void calculate(v);
            }}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <div className={view === "compare" ? "sm:col-span-2" : ""}>
              <TextInput label="Sample message" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} />
            </div>
            <TextInput
              label={view === "compare" ? "First demo password" : "Demo password"}
              value={first}
              required
              onChange={(e) => setFirst(e.target.value)}
            />
            {view === "compare" && (
              <TextInput label="Second demo password" value={second} required onChange={(e) => setSecond(e.target.value)} />
            )}
          </div>
          <Button type="submit" look="primary" disabled={busy}>
            {busy ? "Working" : view === "compare" ? "Compare paths" : "Show the path"}
          </Button>
        </form>
        {error && (
          <p role="alert" className="cut mt-6 p-4 [--edge:var(--color-alarm)]">
            {error}
          </p>
        )}
        {trace && <Player section={player} {...{ trace, index, setIndex, playing, setPlaying }} />}
        {pair && (
          <section aria-label="Round to compare" className={styles.deck}>
            <Segmented showLegend legend="Round" options={ROUND_OPTIONS} value={round} onChange={setRound} />
            <p>
              In the graph, the orange path belongs to the first password and the white path to the second. The details are
              below.
            </p>
          </section>
        )}
      </section>

      {pair ? (
        <Compare key={pair.key} traces={pair.traces} names={pair.names} round={round} />
      ) : (
        <ByteMap
          trace={trace}
          index={index}
          onChoose={(i) => {
            setPlaying(false);
            setIndex(i);
            player.current?.scrollIntoView({ block: "center" });
          }}
        />
      )}
    </>
  );
}

/** Shows a path in the 3D graph until the component goes away. */
function useGraph3D(view: GraphView | null) {
  useEffect(() => {
    live.graph = view;
  });
  useEffect(
    () => () => {
      live.graph = null;
    },
    [],
  );
}

/** On phones the 3D graph stays in view while the player is on screen. */
function usePinnedStage(section: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!section.current) return;
    const observer = new IntersectionObserver(([e]) => useStage.setState({ pinned: e.isIntersecting }), {
      rootMargin: "-60% 0px 0px 0px",
    });
    observer.observe(section.current);
    return () => {
      observer.disconnect();
      useStage.setState({ pinned: false });
    };
  }, [section]);
}

function Player({ section, trace, index, setIndex, playing, setPlaying }: {
  section: React.RefObject<HTMLElement | null>;
  trace: Trace;
  index: number;
  setIndex: (i: number) => void;
  playing: boolean;
  setPlaying: (on: boolean) => void;
}) {
  const [speed, setSpeed] = useState<number>(1);
  const last = trace.steps.length - 1;
  const { round, step, bytes } = trace.steps[index];
  const before = index ? trace.steps[index - 1].bytes : trace.start;
  const info = STEP_INFO[step];
  const path = trace.paths[Math.min(round, ROUNDS - 1)];
  const at = step === "VERNAM" ? 6 : step === "VIC" ? -1 : path.indexOf(step);
  usePinnedStage(section);

  const advance = useEffectEvent(() => {
    if (index < last) setIndex(index + 1);
    if (index + 1 >= last) setPlaying(false);
  });
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(advance, STEP_MS / speed);
    return () => clearTimeout(timer);
  }, [playing, index, speed]);

  const go = (to: number) => {
    setPlaying(false);
    setIndex(Math.max(0, Math.min(last, to)));
  };

  return (
    <section ref={section} aria-label="Path player" className={styles.deck}>
      <div className={styles.deckRow}>
        <Button
          look="primary"
          className="min-w-28"
          onClick={() => {
            if (index === last) setIndex(0);
            setPlaying(!playing);
          }}
        >
          {playing ? "Pause" : "Play"}
        </Button>
        <Button disabled={index === 0} onClick={() => go(index - 1)}>
          Previous
        </Button>
        <Button disabled={index === last} onClick={() => go(index + 1)}>
          Next
        </Button>
      </div>
      <input
        type="range"
        className={styles.scrub}
        min={1}
        max={last + 1}
        value={index + 1}
        aria-label="Step"
        aria-valuetext={`${index + 1}, ${info.name}`}
        onChange={(e) => go(Number(e.target.value) - 1)}
      />
      <div className={styles.deckPair}>
        <Segmented
          showLegend
          legend="Round"
          options={ROUND_OPTIONS}
          value={round < ROUNDS ? round : -1}
          onChange={(r) => go(trace.steps.findIndex((s) => s.round === r))}
        />
        <Segmented showLegend legend="Speed" options={SPEEDS} value={speed} onChange={setSpeed} />
      </div>
      <div className="cut p-5 sm:p-6" aria-live={playing ? "off" : "polite"}>
        <p className="mb-3 text-[15px]">
          Step {index + 1} of {last + 1}
          {round < ROUNDS ? `, round ${round + 1}` : ", after the last round"}
        </p>
        <ol className={styles.route} aria-label={`Path: ${path.map((n) => CIPHER_NAME[n]).join(", ")}`}>
          {path.map((node, i) => (
            <li key={node} data-done={i < at || undefined} data-now={i === at || undefined}>
              <b>{node}</b>
            </li>
          ))}
        </ol>
        <h2 className="title-md">
          {info.name} <span className="text-hot">from {info.source}</span>
        </h2>
        <p className="mt-1 mb-4 min-h-[3.2em]">{info.does}</p>
        <div className="space-y-4">
          <HexBytes label={bytes.length === 32 ? "Before (first 32 bytes, hex)" : "Before (hex)"} bytes={before} />
          <HexBytes label="After, with changed bytes marked" bytes={bytes} compare={before} />
        </div>
      </div>
    </section>
  );
}

/** Counts the bits that differ between two results of the same length. */
function changedBits(a: Uint8Array, b: Uint8Array) {
  let n = 0;
  a.forEach((v, i) => {
    for (let x = v ^ b[i]; x; x &= x - 1) n++;
  });
  return n;
}

function Compare({ traces, names, round }: Result & { round: number }) {
  const same = traces[0].paths.filter((p, i) => p.join() === traces[1].paths[i].join()).length;
  const [a, b] = traces.map((t) => t.steps[t.steps.length - 1].bytes);
  const bits = changedBits(a, b);
  return (
    <section aria-label="Comparison" className={styles.band}>
      <div className={styles.head}>
        <h2 className="title-xl">
          {names[0] === names[1] ? "The same password gives the same path" : "Two passwords, two different journeys"}
        </h2>
        <p>
          {names[0] === names[1]
            ? "With the same salt and the same password, every path and every byte is equal. That is why real messages get a new random salt."
            : `${same === 0 ? "All four rounds use a different path." : `${same} of 4 rounds happen to use the same path, but the subkeys inside each node are still different.`} The results differ in ${bits} of ${a.length * 8} bits.`}
        </p>
      </div>
      <div className={styles.versus}>
        {traces.map((trace, i) => (
          <div key={i} style={{ "--ink": i ? "var(--color-paper)" : "var(--color-hot)" } as React.CSSProperties}>
            <h3>{names[i]}</h3>
            <GraphSvg path={trace.paths[round]} white={i === 1} title={`Path for ${names[i]} in round ${round + 1}: ${trace.paths[round].join(", ")}`} />
            <Paths paths={trace.paths} />
            <div className="mt-6">
              <HexBytes label={i ? "Result (hex), with different bytes marked" : "Result (hex)"} bytes={i ? b : a} compare={i ? a : undefined} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
