"use client";

import { useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { useMedia } from "@/components/ui/use-media";
import { FORBIDDEN, isAllowed, NODES, PATHS, ROUNDS, type NodeId, type Path } from "@/lib/graphlock/graph";
import styles from "./home.module.css";
import { NAME, setSamplePassword, useInView, useSample, useTick } from "./sample";

const AT = Object.fromEntries(
  NODES.map((id, i) => {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    return [id, [Math.round(Math.cos(a) * 250), Math.round(Math.sin(a) * 215)]];
  }),
) as Record<NodeId, [number, number]>;
const LINKS = NODES.flatMap((a, i) => NODES.slice(i + 1).map((b) => [a, b] as const)).filter(([a, b]) => isAllowed(a, b));
const HEX = "M0-52 45-26V26L0 52-45 26V-26Z";

/** Section 4: the whole graph, with the real path of each round. */
export function GraphBoard() {
  const [box, inView] = useInView<HTMLElement>("-15% 0px");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const { password, trace } = useSample();
  /** The round the visitor chose, or null while the rounds take turns. */
  const [chosen, setChosen] = useState<number | null>(null);
  const tick = useTick(inView && !reduced, 420);
  // Six nodes, then a pause.
  const round = chosen ?? Math.floor(tick / 11) % ROUNDS;
  const lit = reduced ? 6 : Math.min(6, tick % 11);
  const path: Path = trace?.paths[round] ?? [];

  return (
    <section ref={box} className={styles.graph} aria-labelledby="graph-title">
      <div className={styles.graphText}>
        <h2 id="graph-title" className="title-xl">
          One graph, {PATHS.length} ways through it
        </h2>
        <p>
          A path may use any grey link. The two red pairs are not allowed: Rail Fence and Route both only move bytes, and
          Keyword and Playfair both only swap them. Side by side, they would do nearly the same work twice.
        </p>
        <label htmlFor="graph-password">Change one letter and every path changes</label>
        <input
          id="graph-password"
          value={password}
          autoComplete="off"
          spellCheck={false}
          maxLength={40}
          onChange={(e) => setSamplePassword(e.target.value)}
        />
        <div role="group" aria-label="Round" className={styles.graphRounds}>
          {Array.from({ length: ROUNDS }, (_, r) => (
            <button key={r} type="button" aria-pressed={r === round} onClick={() => setChosen(r)}>
              <span>Round {r + 1}</span>
              <b>{trace?.paths[r].join(" ")}</b>
            </button>
          ))}
        </div>
        <ButtonLink href="/visualize">Open the graph page</ButtonLink>
      </div>
      <svg
        viewBox="-320 -290 640 580"
        className={styles.graphBoard}
        role="img"
        aria-label={`Six nodes. Path in round ${round + 1}: ${path.map((n) => NAME[n]).join(", ")}.`}
      >
        <defs>
          <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6b7178" />
            <stop offset=".45" stopColor="#3a3e44" />
            <stop offset="1" stopColor="#25282c" />
          </linearGradient>
        </defs>
        {LINKS.map(([a, b]) => (
          <line key={a + b} x1={AT[a][0]} y1={AT[a][1]} x2={AT[b][0]} y2={AT[b][1]} stroke="#7b8188" strokeOpacity=".55" strokeWidth="1.5" />
        ))}
        {FORBIDDEN.map(([a, b]) => {
          const [x, y] = [(AT[a][0] + AT[b][0]) / 2, (AT[a][1] + AT[b][1]) / 2];
          return (
            <g key={a + b} stroke="var(--color-alarm)" strokeWidth="2.5">
              <line x1={AT[a][0]} y1={AT[a][1]} x2={AT[b][0]} y2={AT[b][1]} strokeDasharray="5 9" />
              <circle cx={x} cy={y} r="17" fill="var(--color-low)" />
              <path d={`M${x - 6} ${y - 6}l12 12m0-12l-12 12`} />
            </g>
          );
        })}
        {path.slice(1).map((node, i) => {
          const [from, to] = [AT[path[i]], AT[node]];
          return (
            <line
              key={round + path[i] + node}
              x1={from[0]}
              y1={from[1]}
              x2={to[0]}
              y2={to[1]}
              pathLength={1}
              className={styles.graphPath}
              data-on={i + 1 < lit || undefined}
            />
          );
        })}
        {NODES.map((id) => {
          const place = path.indexOf(id);
          const on = place >= 0 && place < lit;
          return (
            <g key={id} transform={`translate(${AT[id].join(" ")})`} className={styles.graphNode} data-on={on || undefined}>
              <path d={HEX} transform="translate(0 5)" fill="#0f1012" />
              <path d={HEX} fill="url(#metal)" stroke="#8b9198" strokeWidth="1.5" />
              <path d={HEX} transform="scale(.8)" fill="var(--color-low)" className={styles.graphFace} />
              <text y="4" textAnchor="middle" className={styles.graphLetter}>
                {id}
              </text>
              <text y="22" textAnchor="middle" className={styles.graphName}>
                {NAME[id]}
              </text>
            </g>
          );
        })}
      </svg>
    </section>
  );
}
