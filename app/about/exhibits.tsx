"use client";

import { useState } from "react";
import styles from "@/components/pages/pages.module.css";
import { toHex, utf8 } from "@/lib/graphlock/bytes";
import { pad } from "@/lib/graphlock/core";
import type { Trace } from "@/lib/graphlock/trace";

interface Props {
  /** The real steps for the word HELLO, or null while they are calculated. */
  trace: Trace | null;
  password: string;
}

const hexOf = (bytes: Uint8Array) => toHex(bytes).match(/../g) ?? [];

export function KeysExhibit() {
  return (
    <ul className={styles.keys} aria-label="Three keys from one password">
      <li data-hot="">
        <b>Key 1: GraphLock</b>
        <span>chooses the paths and the secret inside each node</span>
      </li>
      <li data-hot="">
        <b>Key 2: the seal</b>
        <span>signs the finished message</span>
      </li>
      <li data-hot="">
        <b>Key 3: AES-256</b>
        <span>locks the outer layer</span>
      </li>
    </ul>
  );
}

export function MessageExhibit() {
  const [text, setText] = useState("سلام 👋");
  const plain = utf8(text);
  const all = hexOf(pad(plain));
  return (
    <>
      <label htmlFor="bytes-text" className="mb-2 block text-[15px]">
        Type something and watch its bytes
      </label>
      <input id="bytes-text" dir="auto" className={styles.field} value={text} maxLength={24} onChange={(e) => setText(e.target.value)} />
      <p className={styles.bytes}>
        {all.slice(0, 48).map((h, i) => (
          <span key={i} data-hot={i >= plain.length || undefined}>
            {h}
          </span>
        ))}
      </p>
      <p className={styles.small}>
        {[...text].length} characters, {plain.length} bytes, and {all.length - plain.length} filler bytes in orange.
      </p>
    </>
  );
}

export function ChainExhibit({ trace, password }: Props) {
  return (
    <>
      {[
        ["Before the chain", trace?.start],
        ["After the chain", trace?.steps[0].bytes],
      ].map(([label, bytes], n) => (
        <div key={n} className={n ? "mt-5" : ""}>
          <p className="text-[15px]">{label as string}</p>
          <p className={styles.bytes}>
            {hexOf((bytes as Uint8Array | undefined) ?? new Uint8Array(16)).map((h, i) => (
              <span key={i} data-hot={n === 1 || undefined} data-dim={(!n && i >= 5) || undefined}>
                {trace ? h : "··"}
              </span>
            ))}
          </p>
        </div>
      ))}
      <p className={styles.small}>Real bytes: the word HELLO with the sample password {password}. The filler repeats before, and not after.</p>
    </>
  );
}

export function PathExhibit({ trace, password }: Props) {
  return (
    <>
      <ol className={styles.four}>
        {[0, 1, 2, 3].map((r) => (
          <li key={r}>
            <span>Round {r + 1}</span>
            <span>
              {(trace?.paths[r] ?? ["", "", "", "", "", ""]).map((n, i) => (
                <span key={i} className={styles.hex}>
                  {n}
                </span>
              ))}
            </span>
          </li>
        ))}
      </ol>
      <p className={styles.small}>The four real paths of the sample password {password}.</p>
    </>
  );
}

export function LayersExhibit() {
  return (
    <ul className={styles.keys} aria-label="The layers, from the inside to the outside">
      <li>
        <b>Four GraphLock rounds</b>
        <span>24 node visits and 4 chains</span>
      </li>
      <li data-hot="">
        <b>Keystream</b>
        <span>XOR, the rule of the Vernam cipher</span>
      </li>
      <li data-hot="">
        <b>AES-256-GCM</b>
        <span>on by default, with a new 12-byte IV</span>
      </li>
    </ul>
  );
}

export function SealExhibit() {
  return (
    <ol className={styles.keys} aria-label="What decryption does">
      <li data-hot="">
        <b>1. Check the seal</b>
        <span>if it is wrong, stop here</span>
      </li>
      <li>
        <b>2. Open AES</b>
        <span>it has its own check as well</span>
      </li>
      <li>
        <b>3. Walk every path backwards</b>
        <span>from round 4 to round 1</span>
      </li>
      <li>
        <b>4. Remove the filler</b>
        <span>and show the message</span>
      </li>
    </ol>
  );
}
