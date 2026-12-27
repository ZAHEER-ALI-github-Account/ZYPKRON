"use client";

import { useState } from "react";
import { CopyButton } from "@/components/ui/copy-button";
import { Button } from "@/components/ui/button";
import { Segmented, TextArea, TextButton, TextInput } from "@/components/ui/field";
import { CipherError, type Cipher, type CipherResult } from "@/lib/ciphers";

const MODES = [
  { value: "encrypt", label: "Encrypt" },
  { value: "decrypt", label: "Decrypt" },
] as const;
type Mode = (typeof MODES)[number]["value"];
type Run = { result: CipherResult } | { error: string };

function attempt(cipher: Cipher, mode: Mode, text: string, keys: Record<string, string>): Run {
  try {
    return { result: cipher[mode](text, keys) };
  } catch (e) {
    if (e instanceof CipherError) return { error: e.message };
    throw e;
  }
}

export function CipherTool({ cipher }: { cipher: Cipher }) {
  const [mode, setMode] = useState<Mode>("encrypt");
  const [text, setText] = useState(cipher.sample.text);
  const [keys, setKeys] = useState(cipher.sample.keys);
  const [run, setRun] = useState<Run | null>(null);

  const change = (update: () => void) => {
    update();
    setRun(null);
  };
  const swap = (to: Mode, nextText: string) =>
    change(() => {
      setMode(to);
      setText(nextText);
    });

  return (
    <article aria-labelledby="cipher-name">
      <h2 id="cipher-name" className="title-xl">
        {cipher.name}
      </h2>
      <p className="mt-3 max-w-2xl text-lg text-ash">{cipher.summary}</p>
      <form
        className="mt-7 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          setRun(attempt(cipher, mode, text, keys));
        }}
      >
        <Segmented legend="Mode" options={MODES} value={mode} onChange={(m) => swap(m, m === "encrypt" ? cipher.sample.text : "")} />
        <TextArea
          label={mode === "encrypt" ? "Message" : "Encrypted text"}
          rows={3}
          className="min-h-20"
          maxLength={5000}
          value={text}
          onChange={(e) => change(() => setText(e.target.value))}
        />
        {cipher.fields.length > 0 ? (
          cipher.fields.map((f) => (
            <TextInput
              key={f.id}
              label={f.label}
              hint={f.help}
              mono
              type={f.kind}
              min={f.min}
              max={f.max}
              value={keys[f.id] ?? ""}
              onChange={(e) => change(() => setKeys({ ...keys, [f.id]: e.target.value }))}
              action={
                f.generate &&
                mode === "encrypt" && (
                  <TextButton onClick={() => change(() => setKeys({ ...keys, [f.id]: f.generate!(text) }))}>
                    Generate key
                  </TextButton>
                )
              }
            />
          ))
        ) : (
          <p className="text-sm text-ash">This cipher has no key.</p>
        )}
        <Button type="submit" look="primary">
          {mode === "encrypt" ? "Encrypt" : "Decrypt"}
        </Button>
      </form>

      <div aria-live="polite">
        {run && "error" in run && <p className="cut mt-6 p-4 [--edge:var(--color-alarm)]">{run.error}</p>}
        {run && "result" in run && (
          <section aria-label="Result" className="cut mt-8 space-y-5 p-5 sm:p-6">
            <output data-testid="lab-result" className="block font-mono text-lg break-all whitespace-pre-wrap text-copper">
              {run.result.output || "Nothing to show. The message has no supported characters."}
            </output>
            <div className="flex flex-wrap gap-3">
              <CopyButton text={run.result.output} />
              {mode === "encrypt" && <Button onClick={() => swap("decrypt", run.result.output)}>Decrypt this</Button>}
            </div>
            {run.result.notes.length > 0 && (
              <ul className="space-y-1 border-l-2 border-copper pl-4 text-sm">
                {run.result.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
            <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
              {run.result.steps.map((s) => (
                <div key={s.title} className="min-w-0">
                  <h3 className="mb-1.5 text-sm font-semibold">{s.title}</h3>
                  <pre
                    tabIndex={0}
                    className="overflow-x-auto border border-steel bg-void p-3 font-mono text-[0.8125rem] leading-relaxed text-ash"
                  >
                    {s.lines.join("\n")}
                  </pre>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <dl className="mt-10 grid gap-6 border-t border-steel pt-6 md:grid-cols-2">
        <div>
          <dt className="mb-1 font-semibold">Known weakness</dt>
          <dd className="text-ash">{cipher.weakness}</dd>
        </div>
        <div>
          <dt className="mb-1 font-semibold">Part used in GraphLock</dt>
          <dd className="text-ash">{cipher.graphlock}</dd>
        </div>
      </dl>
    </article>
  );
}
