"use client";

import { useEffect, useState } from "react";
import { useInView } from "@/components/home/sample";
import styles from "@/components/pages/pages.module.css";
import { Button } from "@/components/ui/button";
import { fromBase64Url, toHex } from "@/lib/graphlock/bytes";
import { graphLock } from "@/lib/graphlock/client";

const TEXT = "Meet me at nine.";
const PASSWORD = "demo-only-password";

/** Sizes in bytes. The body takes what is left. */
const PARTS = [
  { name: "ZPK1", size: 4, about: "The name of the format, so the page knows what it is reading." },
  { name: "flags", size: 1, about: "Says if the AES layer is on." },
  { name: "salt", size: 16, about: "Random for every message. It makes the keys and the paths new." },
  { name: "IV", size: 12, about: "Random start value for AES. Only there when AES is on." },
  { name: "body", size: 0, about: "Your message, after GraphLock and AES. The last 16 bytes are the check of AES itself." },
  { name: "HMAC", size: 32, about: "The seal over everything before it." },
];
const FIXED = PARTS.reduce((n, p) => n + p.size, 0);

/** A real encrypted message, cut into its parts. */
export function FormatView() {
  const [box, near] = useInView<HTMLElement>();
  const [bytes, setBytes] = useState<string[]>([]);
  const [run, setRun] = useState(0);
  const [part, setPart] = useState(2);

  useEffect(() => {
    if (!near) return;
    let stale = false;
    // Not while someone only scrolls past, because the live tests below need the processor too.
    const wait = setTimeout(
      () =>
        graphLock("encrypt", TEXT, PASSWORD, true).then(
          ({ token }) => !stale && setBytes(toHex(fromBase64Url(token)!).match(/../g)!),
          () => {},
        ),
      run ? 0 : 500,
    );
    return () => {
      stale = true;
      clearTimeout(wait);
    };
  }, [near, run]);

  const sizes = PARTS.map((p) => p.size || Math.max(0, bytes.length - FIXED));
  const parts = PARTS.map((p, i) => ({ ...p, size: sizes[i], from: sizes.slice(0, i).reduce((a, b) => a + b, 0) }));
  const partOf = (i: number) => parts.findIndex((p) => i >= p.from && i < p.from + p.size);

  return (
    <section ref={box} className={styles.band} aria-labelledby="format">
      <div className={styles.head}>
        <h2 id="format" className="title-xl">
          Inside one encrypted message
        </h2>
        <p>
          This is a real result for &ldquo;{TEXT}&rdquo;, made in your browser. Everything is joined and written as base64url
          text, so it is safe to paste into a chat or an email.
        </p>
      </div>
      <div className={styles.format}>
        <div>
          {parts.map((p, i) => (
            <button key={p.name} type="button" aria-pressed={i === part} onClick={() => setPart(i)} onPointerEnter={() => setPart(i)}>
              <b>{p.name}</b>
              <span>{p.about}</span>
              <span>{p.size ? `${p.size} byte${p.size > 1 ? "s" : ""}` : ""}</span>
            </button>
          ))}
        </div>
        <div>
          <div className={styles.dump} role="img" aria-label={`${bytes.length} bytes in hex. ${parts[part].name} takes ${parts[part].size} of them.`}>
            {bytes.map((h, i) => (
              <span key={i} data-on={partOf(i) === part || undefined} onPointerEnter={() => setPart(partOf(i))}>
                {h}
              </span>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-5">
            <Button onClick={() => setRun(run + 1)}>Encrypt it again</Button>
            <span className="text-[15px]">The salt, the IV, the body and the seal all change. Only the first five bytes stay.</span>
          </div>
        </div>
      </div>
    </section>
  );
}
