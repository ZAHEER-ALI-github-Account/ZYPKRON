import { ROUNDS } from "@/lib/graphlock/graph";
import type { Trace } from "@/lib/graphlock/trace";
import { STEP_INFO } from "@/lib/steps";
import styles from "./home.module.css";
import { NAME, useSample } from "./sample";

export interface StepProps {
  /** This step is on screen now. */
  on: boolean;
  trace: Trace | null;
  /** Position in the real trace, or -1. */
  step: number;
}

const HEX = "M0-40 34.6-20V20L0 40-34.6 20V-20Z";

/** The password goes through a slow machine and leaves as three keys. */
export function PasswordStep({ on }: StepProps) {
  const password = useSample((s) => s.password);
  return (
    <>
      <h3>Password</h3>
      <p>Your password is mixed with a random salt 600,000 times. That slows down guessing. Three separate keys come out.</p>
      <svg viewBox="0 0 440 150" className={styles.draw} data-on={on || undefined} aria-hidden="true">
        <text x="0" y="66" className={styles.drawMono}>
          {password.slice(0, 12)}
        </text>
        <path d="M0 80H118" className={styles.drawLine} />
        <g transform="translate(178 75)">
          {[58, 46, 34, 22].map((r, i) => (
            <circle key={r} r={r} className={styles.dial} style={{ animationDuration: `${3 + i * 1.6}s`, strokeDasharray: `${r * 1.9} ${r * 0.5}` }} />
          ))}
          <path d={HEX} transform="scale(.28)" fill="var(--color-hot)" />
        </g>
        {["GraphLock key", "Seal key", "AES key"].map((name, i) => (
          <g key={name}>
            <path d={`M240 75C275 75 270 ${27 + i * 48} 305 ${27 + i * 48}`} pathLength={1} className={styles.flow} style={{ animationDelay: `${i * 0.25}s` }} />
            <text x="314" y={33 + i * 48} className={styles.drawText}>
              {name}
            </text>
          </g>
        ))}
      </svg>
    </>
  );
}

/** Round 1: the energy in the chest and this list show the same node. */
export function GraphStep({ on, trace, step }: StepProps) {
  const path = trace?.paths[0] ?? [];
  const now = trace && on && step >= 0 ? trace.steps[step].step : null;
  return (
    <>
      <h3>Graph path</h3>
      <p>The chest opens. Six nodes, six cipher parts. The key picks one path that visits every node once.</p>
      <ol className={styles.chain} aria-label="Path in round 1">
        {path.map((node) => (
          <li key={node} data-now={now === node || undefined}>
            <b aria-hidden="true">{node}</b>
            <span>{NAME[node]}</span>
          </li>
        ))}
      </ol>
      <p className={styles.note}>{now ? STEP_INFO[now].does : "The real path of the sample password."}</p>
    </>
  );
}

/** All four real paths. The lit letter is the step that runs in the chest. */
export function RoundsStep({ on, trace, step }: StepProps) {
  const now = trace && on && step >= 0 ? trace.steps[step] : null;
  return (
    <>
      <h3>Four rounds</h3>
      <p>
        The message goes round four times. Each round has its own ring and its own path, so the order of the ciphers keeps
        changing.
      </p>
      <ol className={styles.rounds}>
        {Array.from({ length: ROUNDS }, (_, r) => (
          <li key={r} data-now={now?.round === r || undefined}>
            <span>Round {r + 1}</span>
            {trace?.paths[r].map((node) => (
              <b key={node} data-now={(now?.round === r && now.step === node) || undefined}>
                {node}
              </b>
            ))}
          </li>
        ))}
      </ol>
      <p className={styles.note}>After round 4, every byte is combined with a keystream made from the key.</p>
    </>
  );
}

/** The parts of a finished message, in their real order. */
export function SealStep({ on }: StepProps) {
  const parts = [
    ["Salt", 16],
    ["IV", 12],
    ["Locked message", 64],
    ["Seal", 32],
  ] as const;
  let x = 0;
  return (
    <>
      <h3>Seal</h3>
      <p>AES-256-GCM closes around the result. Then a seal is added, so any change to the message is noticed.</p>
      <svg viewBox="0 0 440 132" className={styles.draw} data-on={on || undefined} aria-hidden="true">
        {parts.map(([name, size], i) => {
          const width = size * 3.35;
          const at = x;
          x += width + 8;
          return (
            <g key={name} className={styles.piece} style={{ animationDelay: `${i * 0.18}s` }}>
              <path d={`M${at} 40H${at + width - 8}l8 8V84H${at + 8}l-8-8Z`} fill={name === "Seal" ? "var(--color-hot)" : name === "Locked message" ? "var(--color-hi)" : "var(--color-edge)"} />
              <text x={at + width / 2} y="67" textAnchor="middle" className={styles.drawText} fill={name === "Seal" ? "var(--color-ink)" : undefined}>
                {name}
              </text>
            </g>
          );
        })}
        <path d="M0 98V108H316V98" pathLength={1} className={styles.flow} style={{ animationDelay: ".9s" }} />
        <text x="158" y="127" textAnchor="middle" className={styles.drawText}>
          The seal protects all of this
        </text>
      </svg>
    </>
  );
}
