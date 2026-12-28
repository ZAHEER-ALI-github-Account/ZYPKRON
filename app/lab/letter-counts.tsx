"use client";

import { useState } from "react";
import styles from "@/components/pages/pages.module.css";
import { CIPHERS } from "@/lib/ciphers";
import { ALPHABET } from "@/lib/ciphers/shared";

const TEXT =
  "The library closes at nine, so meet me near the east entrance after the last bell. Bring the letter, the small green notebook and nothing else. If the street lamps are still dark, wait there until seven minutes past the hour and then leave the package under the seat.";

const run = (id: string) => {
  const cipher = CIPHERS.find((c) => c.id === id)!;
  return cipher.encrypt(TEXT, cipher.sample.keys).output;
};

function shares(text: string) {
  const letters = text.toUpperCase().replace(/[^A-Z]/g, "");
  return [...ALPHABET].map((l) => [...letters].filter((c) => c === l).length / letters.length);
}

/** Calculated here with the real ciphers of this page. */
const CHARTS = [
  { title: "The plain message", note: "English has a shape: E, T and A stand out, and some letters hardly appear.", data: shares(TEXT) },
  { title: "After Rail Fence", note: "Nothing changes. The letters only moved, so the counts are the same.", data: shares(run("rail-fence")) },
  { title: "After a shift of three", note: "The Caesar cipher keeps the shape and moves it three places. Find the tallest bar and you have found E.", data: shares(run("caesar")) },
  { title: "After Vigenere", note: "Flatter, because one letter can become several. Longer texts still give the key length away.", data: shares(run("vigenere")) },
];
const TOP = Math.max(...CHARTS.flatMap((c) => c.data));
const [W, H] = [520, 150];
const SLOT = W / 26;

const percent = (n: number) => `${(n * 100).toFixed(1)}%`;

/** Four charts with one scale, so their shapes can be compared. */
export function LetterCounts() {
  const [over, setOver] = useState(4);
  return (
    <section className={styles.band} aria-labelledby="counts-title">
      <div className={styles.head}>
        <h2 id="counts-title" className="title-xl">
          How old ciphers give themselves away
        </h2>
        <p>
          Count the letters of a secret text and compare them with normal English. This is how most of these ciphers were
          broken. Point at a letter to follow it through all four charts.
        </p>
      </div>
      <div className={styles.counts}>
        {CHARTS.map(({ title, note, data }) => (
          <div key={title}>
            <h3>{title}</h3>
            <p>{note}</p>
            <svg viewBox={`0 -26 ${W} ${H + 46}`} role="img" aria-label={`${title}. Most common: ${top3(data)}.`} onPointerLeave={() => setOver(4)}>
              <path d={`M0 ${H}H${W}`} stroke="var(--color-line)" />
              {data.map((share, i) => {
                const h = (share / TOP) * H;
                const on = i === over;
                return (
                  <g key={i} onPointerEnter={() => setOver(i)}>
                    <rect x={i * SLOT} y={-26} width={SLOT} height={H + 46} fill="transparent" />
                    <path
                      d={h > 4 ? `M${i * SLOT + 2} ${H}V${H - h + 3}q0-3 3-3h${SLOT - 10}q3 0 3 3V${H}Z` : `M${i * SLOT + 2} ${H - h}h${SLOT - 4}V${H}h-${SLOT - 4}Z`}
                      className={styles.countBar}
                      data-on={on || undefined}
                    />
                    <text x={(i + 0.5) * SLOT} y={H + 16} textAnchor="middle" data-on={on || undefined}>
                      {ALPHABET[i]}
                    </text>
                    {on && (
                      <text x={Math.min(W - 20, Math.max(20, (i + 0.5) * SLOT))} y={H - h - 8} textAnchor="middle" data-on="">
                        {percent(share)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        ))}
      </div>
    </section>
  );
}

function top3(data: number[]) {
  return data
    .map((share, i) => [share, ALPHABET[i]] as const)
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map(([share, letter]) => `${letter} ${percent(share)}`)
    .join(", ");
}
