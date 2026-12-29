import styles from "./break.module.css";

export type Mark = "open" | "running" | "broken" | "partial" | "held";
export const MARK_TEXT: Record<Mark, string> = {
  open: "not tried yet",
  running: "running",
  broken: "broken",
  partial: "partly read",
  held: "not broken",
};

/** They run in from the edge and leave the number in the middle free. */
const CRACKS = ["M32 5 30 12l5 4-1 4M4 38l8-2 1-5M20 51l1-7-5-4", "M46 24l-8 2 1 5M10 10l3 6-5 5", "M37 46l-4-5 3-4M21 3l-2 8"];

/** The twelve ciphers and GraphLock. A broken plate has cracks. */
export function Path({ stops, at, onPick }: { stops: { name: string; label: string; mark: Mark }[]; at: number; onPick: (i: number) => void }) {
  return (
    <nav aria-label="Ciphers on the way">
      <ol className={styles.path}>
        {stops.map(({ name, label, mark }, i) => (
          <li key={name}>
            <button type="button" onClick={() => onPick(i)} aria-current={i === at ? "step" : undefined} aria-label={`${label} ${name}, ${MARK_TEXT[mark]}`} title={name} data-mark={mark}>
              <svg viewBox="0 0 48 55" aria-hidden="true">
                <path d="M24 1 47 14v27L24 54 1 41V14Z" />
                {(mark === "broken" || mark === "partial") && CRACKS.slice(0, mark === "broken" ? 3 : 1).map((d) => <path key={d} d={d} className={styles.crack} />)}
              </svg>
              <span>{label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
