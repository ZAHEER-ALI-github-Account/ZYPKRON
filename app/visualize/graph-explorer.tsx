"use client";

import { useEffect, useRef, useState } from "react";
import { live, useStage, type GraphView } from "@/components/three/stage-store";
import { GraphSvg } from "@/components/graph/graph-svg";
import { Button } from "@/components/ui/button";
import { Segmented, TextInput } from "@/components/ui/field";
import { HexBytes } from "@/components/ui/hex-bytes";
import { Paths } from "@/components/ui/paths";
import { graphLock } from "@/lib/graphlock/client";
import { GraphLockError } from "@/lib/graphlock/errors";
import { ROUNDS } from "@/lib/graphlock/graph";
import type { Trace } from "@/lib/graphlock/trace";
import { STEP_INFO } from "@/lib/steps";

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

export function GraphExplorer() {
  const [view, setView] = useState<View>("follow");
  const [text, setText] = useState("HELLO");
  const [first, setFirst] = useState("karachi123");
  const [second, setSecond] = useState("karachi124");
  const [result, setResult] = useState<{ id: number; traces: Trace[]; names: string[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const runId = useRef(0);

  function clear() {
    runId.current++;
    setResult(null);
    setBusy(false);
    setError("");
  }

  async function run(event: React.SubmitEvent) {
    event.preventDefault();
    const id = ++runId.current;
    setBusy(true);
    setError("");
    try {
      const names = view === "compare" ? [first, second] : [first];
      const traces = await Promise.all(names.map((p) => graphLock("demoTrace", text, p)));
      if (id === runId.current) setResult({ id, traces, names });
    } catch (e) {
      if (id === runId.current) {
        setError(e instanceof GraphLockError ? e.message : "Something went wrong. Please try again.");
      }
    }
    if (id === runId.current) setBusy(false);
  }

  return (
    <div className="mx-auto max-w-[1520px] px-4 pt-8 pb-20 sm:px-8 lg:pt-12">
      <div className="stage-space" />
      <div className="lg:ml-auto lg:w-[56%]">
        <h1 className="title-xl">See the path a password draws</h1>
        <p className="mt-3 mb-7 max-w-xl text-ash">
          This page uses one fixed demo salt so that results can be compared.{" "}
          <strong className="font-semibold text-bone">Do not enter a real password here.</strong>
        </p>
        <form onSubmit={run} className="space-y-5">
          <Segmented
            legend="View"
            options={VIEWS}
            value={view}
            onChange={(v) => {
              setView(v);
              clear();
            }}
          />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextInput label="Sample message" value={text} maxLength={200} onChange={(e) => setText(e.target.value)} />
            <TextInput
              label={view === "compare" ? "First demo password" : "Demo password"}
              value={first}
              required
              onChange={(e) => setFirst(e.target.value)}
            />
            {view === "compare" && (
              <div className="sm:col-start-2">
                <TextInput
                  label="Second demo password"
                  value={second}
                  required
                  onChange={(e) => setSecond(e.target.value)}
                />
              </div>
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
        {result?.traces.length === 1 && <Player key={result.id} trace={result.traces[0]} />}
        {result?.traces.length === 2 && <Compare {...result} />}
      </div>
    </div>
  );
}

/** Shows a path in the 3D graph until the component goes away. */
function useGraph3D({ path, second, step }: GraphView) {
  useEffect(() => {
    live.graph = { path, second, step };
  }, [path, second, step]);
  useEffect(
    () => () => {
      live.graph = null;
    },
    [],
  );
}

/** On phones the 3D graph stays in view while the player is on screen. */
function usePinnedStage() {
  const section = useRef<HTMLElement>(null);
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
  }, []);
  return section;
}

function Player({ trace }: { trace: Trace }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const last = trace.steps.length - 1;
  const { round, step, bytes } = trace.steps[index];
  const before = index ? trace.steps[index - 1].bytes : trace.start;
  const info = STEP_INFO[step];
  const shownRound = Math.min(round, ROUNDS - 1);
  const flat = useStage((s) => s.failed || !s.ready);
  const section = usePinnedStage();
  useGraph3D({ path: trace.paths[shownRound], step });

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (index < last) setIndex(index + 1);
      if (index + 1 >= last) setPlaying(false);
    }, STEP_MS / speed);
    return () => clearTimeout(timer);
  }, [playing, index, last, speed]);

  const go = (to: number) => {
    setPlaying(false);
    setIndex(Math.max(0, Math.min(last, to)));
  };

  return (
    <section ref={section} aria-label="Path player" className="mt-10 space-y-6">
      {flat ? (
        <GraphSvg
          path={trace.paths[shownRound]}
          active={step}
          title={`Round ${shownRound + 1} path: ${trace.paths[shownRound].join(", ")}`}
        />
      ) : (
        <p className="font-mono text-copper">
          Round {shownRound + 1} path: {trace.paths[shownRound].join(" → ")}
        </p>
      )}
      <div className="space-y-6">
        <div className="flex flex-wrap gap-3">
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
        <div className="grid gap-5 xs:grid-cols-2">
          <Segmented
            showLegend
            legend="Round"
            options={ROUND_OPTIONS}
            value={round < ROUNDS ? round : -1}
            onChange={(r) => go(trace.steps.findIndex((s) => s.round === r))}
          />
          <Segmented showLegend legend="Speed" options={SPEEDS} value={speed} onChange={setSpeed} />
        </div>
        <div className="cut space-y-4 p-5" aria-live={playing ? "off" : "polite"}>
          <p className="tech">
            Step {index + 1} of {last + 1}
            {round < ROUNDS ? `, round ${round + 1}` : ", after the last round"}
          </p>
          <div>
            <h2 className="title-md">
              {info.name} <span className="text-copper">from {info.source}</span>
            </h2>
            <p className="mt-1 text-ash">{info.does}</p>
          </div>
          <HexBytes label={bytes.length === 32 ? "Before (first 32 bytes, hex)" : "Before (hex)"} bytes={before} />
          <HexBytes label="After, with changed bytes marked" bytes={bytes} compare={before} />
        </div>
      </div>
    </section>
  );
}

function Compare({ traces, names }: { traces: Trace[]; names: string[] }) {
  const [round, setRound] = useState(0);
  useGraph3D({ path: traces[0].paths[round], second: traces[1].paths[round] });
  const same = traces[0].paths.filter((p, i) => p.join() === traces[1].paths[i].join()).length;
  return (
    <section aria-label="Comparison" className="mt-10">
      <div className="mb-6 max-w-xs">
        <Segmented showLegend legend="Round" options={ROUND_OPTIONS} value={round} onChange={setRound} />
      </div>
      <p className="mb-6 text-sm text-ash">
        In the 3D graph, the copper path belongs to the first password and the white path to the second.
      </p>
      <div className="grid gap-10 md:grid-cols-2">
        {traces.map((trace, i) => (
          <div key={i} className="min-w-0 space-y-4">
            <h2 className="font-mono text-copper wrap-anywhere">{names[i]}</h2>
            <GraphSvg path={trace.paths[round]} title={`Path for ${names[i]}: ${trace.paths[round].join(", ")}`} />
            <Paths paths={trace.paths} />
            <HexBytes label="Result bytes (hex)" bytes={trace.steps[trace.steps.length - 1].bytes} />
          </div>
        ))}
      </div>
      <p className="mt-6 text-ash">
        {same === 0
          ? "All four rounds use a different path."
          : `${same} of 4 rounds happen to use the same path. The subkeys inside each node are still different unless the passwords match.`}
      </p>
    </section>
  );
}
