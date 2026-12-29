"use client";

import { useEffect, useState } from "react";
import { useInView } from "@/components/home/sample";
import pages from "@/components/pages/pages.module.css";
import { TRIAL_MESSAGE } from "@/lib/attacks/trial";
import { CIPHERS } from "@/lib/ciphers";
import { fromBase64Url, utf8 } from "@/lib/graphlock/bytes";
import { graphLock } from "@/lib/graphlock/client";
import { generatePassword } from "@/lib/password";
import styles from "./break.module.css";

const count = (bytes: Uint8Array) => {
  const out = new Array<number>(256).fill(0);
  bytes.forEach((b) => (out[b] += 1 / bytes.length));
  return out;
};
const mono = CIPHERS.find((c) => c.id === "monoalphabetic")!;
const PLAIN = TRIAL_MESSAGE.toUpperCase();
const FIXED = [
  { title: "The message", note: "The tall bar is the space. The group on its right are the letters, and E and T stand out.", data: count(utf8(PLAIN)) },
  { title: "After Monoalphabetic", note: "The same bars in another order. This is what the letter count attack reads.", data: count(utf8(mono.encrypt(PLAIN, mono.sample.keys).output)) },
];
const TOP = Math.max(...FIXED.flatMap((c) => c.data));
const [W, H] = [512, 170];
const percent = (n: number) => `${(n * 100).toFixed(1)}%`;

/** Three charts with one scale: how often each of the 256 byte values appears. */
export function ByteCharts() {
  const [box, inView] = useInView<HTMLElement>("300px");
  const [locked, setLocked] = useState<number[] | string | null>(null);
  const [over, setOver] = useState(32);

  useEffect(() => {
    if (!inView || locked) return;
    let gone = false;
    graphLock("encrypt", PLAIN, generatePassword(), false).then(
      ({ token }) => !gone && setLocked(count(fromBase64Url(token)!.slice(21, -32))),
      (e: Error) => !gone && setLocked(e.message),
    );
    return () => {
      gone = true;
    };
  }, [inView, locked]);

  const data = Array.isArray(locked) ? locked : null;
  const charts = [
    ...FIXED,
    {
      title: "After GraphLock, without AES",
      note: data ? `Flat. ${data.filter((n) => n > 0).length} different values appear, and the most common one reaches only ${percent(Math.max(...data))}.` : typeof locked === "string" ? locked : "Encrypting the message now.",
      data,
    },
  ];
  return (
    <section ref={box} className={pages.band} aria-labelledby="bytes-title">
      <div className={pages.head}>
        <h2 id="bytes-title" className="title-xl">
          What an attacker can count
        </h2>
        <p>
          One message, three times, with one scale. Each bar is one of the 256 byte values. Old ciphers leave a shape to hold on to. Move over the bars to
          compare one value.
        </p>
      </div>
      <div className={styles.charts}>
        {charts.map(({ title, note, data }) => (
          <div key={title}>
            <h3>{title}</h3>
            <svg
              viewBox={`0 -8 ${W} ${H + 32}`}
              role="img"
              aria-label={`${title}. ${note}`}
              onPointerMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                setOver(Math.max(0, Math.min(255, Math.floor(((e.clientX - r.left) / r.width) * 256))));
              }}
            >
              <path d={`M${over * 2 + 1} -8V${H}`} stroke="var(--color-line)" />
              <path d={(data ?? []).map((n, i) => (n ? `M${i * 2} ${H}v${-(n / TOP) * H}h2V${H}Z` : "")).join("")} className={styles.bytes} />
              {data && data[over] > 0 && <rect x={over * 2 - 0.5} y={H - (data[over] / TOP) * H} width={3} height={(data[over] / TOP) * H} fill="var(--color-paper)" />}
              <path d={`M0 ${H}H${W}`} stroke="var(--color-line)" />
              <text x={0} y={H + 18}>0</text>
              <text x={W / 2} y={H + 18} textAnchor="middle">128</text>
              <text x={W} y={H + 18} textAnchor="end">255</text>
            </svg>
            <p className={styles.reading}>
              Byte {over}
              {over >= 33 && over < 127 ? ` (${String.fromCharCode(over)})` : over === 32 ? " (space)" : ""}: {data ? percent(data[over]) : "..."}
            </p>
            <p>{note}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
