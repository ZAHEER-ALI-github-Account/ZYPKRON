"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useMedia } from "@/components/ui/use-media";
import { graphLock } from "@/lib/graphlock/client";
import styles from "./home.module.css";
import { useInView, useSample } from "./sample";

const FIRST = "Meet me at the library at five.";

/** A real message and its real ciphertext. The password and message stay in this component. */
export function BeforeAfter() {
  const [message, setMessage] = useState(FIRST);
  const [turn, setTurn] = useState(0);
  const [token, setToken] = useState("");
  const [shown, setShown] = useState(0);
  const password = useSample((s) => s.password);
  const [box, inView] = useInView<HTMLDivElement>("-20% 0px");
  const seen = useRef(false);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    if (!inView && !seen.current) return;
    seen.current = true;
    if (!message || !password) return;
    let stale = false;
    const wait = setTimeout(
      () =>
        graphLock("encrypt", message, password, true).then(
          (result) => {
            if (stale) return;
            setToken(result.token);
            setShown(0);
          },
          () => {},
        ),
      250,
    );
    return () => {
      stale = true;
      clearTimeout(wait);
    };
  }, [inView, message, password, turn]);

  const letters = Array.from(message);
  const done = reduced ? token.length : shown;
  const each = Math.max(1, token.length / Math.max(1, letters.length));

  useEffect(() => {
    if (!inView || reduced || shown >= token.length) return;
    const timer = setTimeout(() => setShown((n) => Math.min(token.length, n + 2)), 26);
    return () => clearTimeout(timer);
  }, [inView, reduced, shown, token]);

  return (
    <section className={styles.before} aria-labelledby="before-title">
      <div className={styles.beforeHead}>
        <h2 id="before-title" className="title-xl">
          Readable before. Noise after.
        </h2>
        <p>
          This runs the real encryption in your browser, with the sample password above. Press the button and the same
          message gives a completely different text, because every message gets its own random salt.
        </p>
      </div>
      <div ref={box} className={styles.beforeBody}>
        <div className={styles.plain}>
          <label htmlFor="home-message">Your message</label>
          <input
            id="home-message"
            value={message}
            maxLength={44}
            autoComplete="off"
            onChange={(e) => {
              setMessage(e.target.value);
              setToken("");
            }}
          />
          <p aria-hidden="true" className={styles.plainText}>
            {letters.map((c, i) => (
              <span key={i} data-gone={(done < token.length && done >= (i + 1) * each) || undefined}>
                {c}
              </span>
            ))}
          </p>
        </div>
        <div className={styles.cipher}>
          <span className={styles.cipherLabel}>What anyone else sees</span>
          <p aria-hidden="true" className={styles.cipherText}>
            {token.slice(0, done)}
            {done < token.length && <i />}
          </p>
          <p role="status" className="sr-only">
            {token && done === token.length && `Encrypted text, ${token.length} characters.`}
          </p>
        </div>
      </div>
      <div className={styles.beforeFoot}>
        <Button onClick={() => setTurn(turn + 1)}>Encrypt again</Button>
        <p>
          {token
            ? `${letters.length} characters in, ${token.length} characters out. The extra length is mostly the salt, the padding and the two seals.`
            : message && password
              ? "Encrypting your message."
              : "Write a message and a sample password first."}
        </p>
      </div>
    </section>
  );
}
