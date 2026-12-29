import { useId, useState } from "react";
import styles from "./break.module.css";

export type Mark = "open" | "running" | "broken" | "partial" | "held";
export const MARK_TEXT: Record<Mark, string> = {
  open: "not tried yet",
  running: "running",
  broken: "broken",
  partial: "partly read",
  held: "not broken",
};

export interface PathStop {
  name: string;
  /** The number in the hexagon. */
  label: string;
  /** The weakness in a few words. */
  flaw: string;
  mark: Mark;
}

/** They run in from the edge and leave the number in the middle free. */
const CRACKS = ["M32 5 30 12l5 4-1 4M4 38l8-2 1-5M20 51l1-7-5-4", "M46 24l-8 2 1 5M10 10l3 6-5 5", "M37 46l-4-5 3-4M21 3l-2 8"];

/** The twelve ciphers and GraphLock. A press attacks only that one. A broken plate has cracks. */
export function Path({ stops, at, onPick }: { stops: PathStop[]; at: number; onPick: (i: number) => void }) {
  const id = useId();
  const [over, setOver] = useState<number | null>(null);
  const told = stops[over ?? at];
  return (
    <nav aria-label="Ciphers on the way">
      <ol className={styles.path} onPointerLeave={() => setOver(null)}>
        {stops.map(({ name, label, mark }, i) => (
          <li key={name}>
            <button
              type="button"
              onClick={() => onPick(i)}
              onPointerEnter={() => setOver(i)}
              onFocus={() => setOver(i)}
              onBlur={() => setOver(null)}
              aria-current={i === at ? "step" : undefined}
              aria-label={`${label} ${name}, ${MARK_TEXT[mark]}`}
              aria-describedby={id}
              data-mark={mark}
            >
              <span className={styles.plate}>
                <svg viewBox="0 0 48 55" aria-hidden="true">
                  <path d="M24 1 47 14v27L24 54 1 41V14Z" />
                  {(mark === "broken" || mark === "partial") && CRACKS.slice(0, mark === "broken" ? 3 : 1).map((d) => <path key={d} d={d} className={styles.crack} />)}
                </svg>
                <span>{label}</span>
              </span>{" "}
              <span className={styles.name} data-name={name}>
                {name}
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p id={id} className={styles.flaw}>
        <b>{told.name}:</b> {told.flaw}
      </p>
    </nav>
  );
}
