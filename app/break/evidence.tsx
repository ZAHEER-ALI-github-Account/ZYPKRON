import { useId } from "react";
import type { Evidence } from "@/lib/attacks/types";
import { UNKNOWN } from "@/lib/attacks/types";
import styles from "./break.module.css";

/** What the attack found on its way. */
export function EvidenceView({ item }: { item: Evidence }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={styles.evidence}>
      <h4 id={id}>{item.title}</h4>
      {item.kind === "lines" && (
        <pre tabIndex={0} aria-labelledby={id}>
          {item.lines.join("\n")}
        </pre>
      )}
      {item.kind === "tries" && (
        <>
          <ol className={styles.tries} tabIndex={0} aria-labelledby={id}>
            {item.rows.map((row) => (
              <li key={row.label} data-best={row.best || undefined}>
                <b>{row.label}</b>
                <span>{row.text}</span>
                {row.best && <em>Best score</em>}
              </li>
            ))}
          </ol>
          {!!item.more && item.more > 0 && <p>and {item.more} more that look worse</p>}
        </>
      )}
      {item.kind === "map" && (
        <ul className={styles.map} data-wide={item.cells[0]?.[1].length === 2 || undefined}>
          {item.cells.map(([from, to]) => (
            <li key={from} data-known={to !== UNKNOWN || undefined}>
              <span>{from}</span>
              <b>{to}</b>
            </li>
          ))}
        </ul>
      )}
      {item.kind === "bars" && <Bars item={item} />}
    </section>
  );
}

function Bars({ item }: { item: Extract<Evidence, { kind: "bars" }> }) {
  const [W, H] = [560, 130];
  const top = Math.max(item.line?.value ?? 0, ...item.bars.map((b) => b.value)) * 1.15;
  const slot = W / item.bars.length;
  const width = Math.min(20, slot - 4);
  const y = (v: number) => H - (v / top) * H;
  const best = item.bars.reduce((a, b) => (b.value > a.value ? b : a));
  return (
    <>
      <svg viewBox={`0 -4 ${W} ${H + 30}`} role="img" aria-label={`${item.title}. Highest: ${item.label.toLowerCase()} ${best.label} with ${best.value.toFixed(4)}.`} className={styles.bars}>
        <path d={`M0 ${H}H${W}`} stroke="var(--color-line)" />
        {item.bars.map((b, i) => (
          <g key={b.label}>
            <title>{`${item.label} ${b.label}: ${b.value.toFixed(4)}`}</title>
            <rect x={i * slot} y={0} width={slot} height={H + 26} fill="transparent" />
            <rect x={(i + 0.5) * slot - width / 2} y={y(b.value)} width={width} height={H - y(b.value)} data-on={b.on || undefined} />
            {(slot > 28 || i % 2 === 0) && (
              <text x={(i + 0.5) * slot} y={H + 18} textAnchor="middle">
                {b.label}
              </text>
            )}
          </g>
        ))}
        {item.line && <path d={`M0 ${y(item.line.value)}H${W}`} stroke="var(--color-paper)" strokeDasharray="5 5" />}
      </svg>
      {item.line && (
        <p>
          Dashed line: {item.line.label}, {item.line.value}. Below the bars: {item.label.toLowerCase()}.
        </p>
      )}
    </>
  );
}
