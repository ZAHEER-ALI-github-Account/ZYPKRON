"use client";

import { useRef, useState } from "react";
import { TextInput } from "@/components/ui/field";
import { CIPHERS } from "@/lib/ciphers";
import { CipherTool } from "./cipher-tool";

export function CipherLab() {
  const [selected, setSelected] = useState(CIPHERS[0].id);
  const [query, setQuery] = useState("");
  const tool = useRef<HTMLDivElement>(null);
  const cipher = CIPHERS.find((c) => c.id === selected)!;
  const q = query.trim().toLowerCase();
  const matches = CIPHERS.filter((c) => `${c.number} ${c.name} ${c.summary}`.toLowerCase().includes(q));

  function choose(id: string) {
    setSelected(id);
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => tool.current?.scrollIntoView({ block: "start" }));
    }
  }

  return (
    <div className="mx-auto max-w-[1520px] px-4 pt-8 pb-20 sm:px-8 lg:pt-12">
      <h1 className="title-xl">Twelve ciphers, one bench</h1>
      <p className="mt-3 mb-8 max-w-xl text-ash">
        Each one works on its own here. They are for learning only. None of them is safe for real
        secrets by itself.
      </p>
      <div className="grid gap-10 lg:grid-cols-[19rem_minmax(0,1fr)]">
        <div>
          <TextInput label="Search ciphers" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
          <ul className="mt-4 grid border-t border-steel sm:grid-cols-2 lg:grid-cols-1">
            {matches.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  aria-pressed={c.id === selected}
                  onClick={() => choose(c.id)}
                  className="flex min-h-11 w-full cursor-pointer items-baseline gap-4 border-b border-l-2 border-b-steel border-l-transparent bg-void py-2.5 pl-3 text-left text-ash transition-colors hover:text-bone aria-pressed:border-l-copper aria-pressed:bg-graphite aria-pressed:text-bone"
                >
                  <span className="tech w-5 shrink-0">{String(c.number).padStart(2, "0")}</span>
                  {c.name}
                </button>
              </li>
            ))}
          </ul>
          <p role="status" className="mt-3 text-sm text-ash">
            {matches.length === 0 ? "No cipher matches this search." : q && `${matches.length} found`}
          </p>
        </div>
        <div ref={tool} className="scroll-mt-20">
          <CipherTool key={cipher.id} cipher={cipher} />
        </div>
      </div>
    </div>
  );
}
