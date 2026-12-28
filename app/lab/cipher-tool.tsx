"use client";

import { useState } from "react";
import { DEMO } from "@/components/home/cipher-demos";
import styles from "@/components/pages/pages.module.css";
import { CopyButton } from "@/components/ui/copy-button";
import { Button } from "@/components/ui/button";
import { Segmented, TextArea, TextButton, TextInput } from "@/components/ui/field";
import { CipherError, type Cipher, type CipherResult } from "@/lib/ciphers";

const MODES = [
  { value: "encrypt", label: "Encrypt" },
  { value: "decrypt", label: "Decrypt" },
] as const;
type Mode = (typeof MODES)[number]["value"];
/** What the open module does, and why. */
const MOVEMENT: Record<string, string> = {
  caesar: "The inner alphabet turns three letters against the outer one.",
  rot13: "The disc turns half way, which is 13 letters. A second half turn brings it back.",
  monoalphabetic: "Two pins change places at a time, so every letter gets a new partner.",
  "monoalphabetic-keyword": "The key turns in the lock, because one keyword sets the whole alphabet.",
  homophonic: "One stem has seven outlets, and a different one answers each time.",
  playfair: "Two tiles rise, and the other corners of their rectangle answer.",
  hill: "Four blocks turn together, because the matrix mixes them in one move.",
  vigenere: "Five dials turn, each with its own shift.",
  vernam: "Message and key slide into each other, one bit against one bit.",
  vic: "A wave runs through the beads. Each one passes its movement to the next.",
  "rail-fence": "The bead zigzags between three rails.",
  route: "The bead follows the spiral to the centre.",
};

type Run = { result: CipherResult } | { error: string };

function attempt(cipher: Cipher, mode: Mode, text: string, keys: Record<string, string>): Run {
  try {
    return { result: cipher[mode](text, keys) };
  } catch (e) {
    if (e instanceof CipherError) return { error: e.message };
    throw e;
  }
}

export function CipherTool({ cipher, tick }: { cipher: Cipher; tick: number }) {
  const [mode, setMode] = useState<Mode>("encrypt");
  const [text, setText] = useState(cipher.sample.text);
  const [keys, setKeys] = useState(cipher.sample.keys);
  const [run, setRun] = useState<Run | null>(() => attempt(cipher, "encrypt", cipher.sample.text, cipher.sample.keys));

  const change = (update: () => void) => {
    update();
    setRun(null);
  };
  const swap = (to: Mode, nextText: string) =>
    change(() => {
      setMode(to);
      setText(nextText);
    });

  const Demo = DEMO[cipher.id];
  return (
    <article aria-labelledby="cipher-name">
      <div className={styles.toolTop}>
        <div>
          <h2 id="cipher-name" className="title-xl">
            {cipher.name}
          </h2>
          <p className="mt-3">{cipher.summary}</p>
        </div>
        <svg viewBox="0 0 220 124" aria-hidden="true" className={styles.demo}>
          <Demo tick={tick} />
        </svg>
      </div>
      {cipher.id === "vic" && (
        <p className="cut mt-5 p-4 [--edge:var(--color-hot)]">
          This is a simplified teaching version. The real VIC cipher adds a long key schedule and two transpositions.
        </p>
      )}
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
          <p>This cipher has no key.</p>
        )}
        <Button type="submit" look="primary">
          {mode === "encrypt" ? "Encrypt" : "Decrypt"}
        </Button>
      </form>

      <div aria-live="polite">
        {run && "error" in run && <p className="cut mt-6 p-4 [--edge:var(--color-alarm)]">{run.error}</p>}
        {run && "result" in run && (
          <section aria-label="Result" className="cut mt-8 space-y-5 p-5 sm:p-6">
            <output data-testid="lab-result" className="block font-mono text-lg break-all whitespace-pre-wrap text-hot">
              {run.result.output || "Nothing to show. The message has no supported characters."}
            </output>
            <div className="flex flex-wrap gap-3">
              <CopyButton text={run.result.output} />
              {mode === "encrypt" && (
                <Button
                  onClick={() => {
                    const secret = run.result.output;
                    swap("decrypt", secret);
                    setRun(attempt(cipher, "decrypt", secret, keys));
                  }}
                >
                  Decrypt this
                </Button>
              )}
            </div>
            {run.result.notes.length > 0 && (
              <ul className="space-y-1 border-l-2 border-hot pl-4 text-sm">
                {run.result.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
            <div>
              <h3 className="title-md mb-4">Step by step</h3>
              <ol className={styles.steps}>
                {run.result.steps.map((s) => (
                  <li key={s.title}>
                    <h4 className="mb-1.5 font-medium text-paper">{s.title}</h4>
                    <pre
                      tabIndex={0}
                      className="overflow-x-auto border border-edge bg-low p-3 font-mono text-sm leading-relaxed text-soft"
                    >
                      {s.lines.join("\n")}
                    </pre>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        )}
      </div>

      <dl className={styles.facts}>
        <div>
          <dt>Part used in GraphLock</dt>
          <dd>{cipher.graphlock}</dd>
        </div>
        <div>
          <dt>Known weakness</dt>
          <dd>{cipher.weakness}</dd>
        </div>
        <div>
          <dt>What the module shows</dt>
          <dd>{MOVEMENT[cipher.id]}</dd>
        </div>
      </dl>
    </article>
  );
}
