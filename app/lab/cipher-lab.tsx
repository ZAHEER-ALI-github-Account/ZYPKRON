"use client";

import { useRef, useState } from "react";
import { DEMO } from "@/components/home/cipher-demos";
import { useInView, useTick } from "@/components/home/sample";
import styles from "@/components/pages/pages.module.css";
import { useStage } from "@/components/three/stage-store";
import { TextInput } from "@/components/ui/field";
import { useMedia } from "@/components/ui/use-media";
import { CIPHERS } from "@/lib/ciphers";
import { CipherTool } from "./cipher-tool";
import { LetterCounts } from "./letter-counts";

/** "VIC (simplified teaching version)" becomes a name and a small note. */
export const splitName = (name: string) => name.replace(")", "").split(" (");

const HEX = "M-52 0-26-45H26L52 0 26 45H-26Z";

/** The twelve modules as a flat drawing, for the moment before 3D is ready and for browsers without it. */
function FlatRing({ selected, tick }: { selected: number; tick: number }) {
  const Demo = DEMO[CIPHERS[selected].id];
  return (
    <svg viewBox="-330 -300 660 600" role="img" aria-label={`Twelve cipher modules. ${CIPHERS[selected].name} is open.`}>
      {CIPHERS.map((c, i) => {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        return (
          <g key={c.id} transform={`translate(${Math.round(Math.cos(a) * 262)} ${Math.round(Math.sin(a) * 238)})`}>
            <path d={HEX} fill={i === selected ? "#ff7a1a" : "#34383d"} stroke="#8b9198" strokeWidth="1.5" />
            <text textAnchor="middle" y="9" fontSize="26" fontWeight="600" fill={i === selected ? "#17181a" : "#f2f0ec"} className="font-display">
              {String(c.number).padStart(2, "0")}
            </text>
          </g>
        );
      })}
      <path d="M-184 0-92-159H92L184 0 92 159H-92Z" fill="#1b1d20" stroke="#ff7a1a" strokeWidth="2" />
      <svg x="-121" y="-68" width="242" height="136" viewBox="0 0 220 124">
        <Demo tick={tick} />
      </svg>
    </svg>
  );
}

export function CipherLab() {
  const selected = useStage((s) => s.cipher);
  const live3D = useStage((s) => s.ready && !s.failed);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const [query, setQuery] = useState("");
  const [bench, inView] = useInView<HTMLElement>();
  const tick = useTick(inView && !reduced, 1000);
  const tool = useRef<HTMLDivElement>(null);
  const cipher = CIPHERS.find((c) => c.id === selected)!;
  const q = query.trim().toLowerCase();
  const matches = CIPHERS.filter((c) => `${c.number} ${c.name} ${c.summary}`.toLowerCase().includes(q));

  function choose(id: string) {
    useStage.setState({ cipher: id });
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => tool.current?.scrollIntoView({ block: "start" }));
    }
  }

  return (
    <>
      <section ref={bench} className={styles.bench}>
        {/* Clicks here choose a 3D module. The list does the same for the keyboard. */}
        <div data-lab-view className={`${styles.slot} cursor-pointer`} data-live={live3D || undefined}>
          <FlatRing selected={CIPHERS.indexOf(cipher)} tick={tick} />
        </div>
        <h1 className="title-xl">Twelve ciphers, one bench</h1>
        <p className={styles.lead}>
          Choose a module and it comes forward, opens and shows how it moves. They are for learning only.{" "}
          <strong>None of them is safe for real secrets by itself.</strong>
        </p>
        <TextInput label="Search ciphers" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
        <ul className={styles.list}>
          {matches.map((c) => {
            const [name, extra] = splitName(c.name);
            return (
              <li key={c.id}>
                <button type="button" aria-pressed={c.id === selected} onClick={() => choose(c.id)}>
                  <span className={styles.hex}>{String(c.number).padStart(2, "0")}</span>
                  <span>
                    {name}
                    {extra && <small>{extra}</small>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p role="status" className="mt-3 text-[15px]">
          {matches.length === 0 ? "No cipher matches this search." : q && `${matches.length} found`}
        </p>
        <div ref={tool} className="mt-10 scroll-mt-24">
          <CipherTool key={cipher.id} cipher={cipher} tick={tick} />
        </div>
      </section>
      <LetterCounts />
    </>
  );
}
