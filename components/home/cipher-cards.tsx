"use client";

import Link from "next/link";
import { useStage } from "@/components/three/stage-store";
import { useMedia } from "@/components/ui/use-media";
import { CIPHERS } from "@/lib/ciphers";
import { DEMO } from "./cipher-demos";
import styles from "./home.module.css";
import { useInView, useTick } from "./sample";

/** Section 5: twelve cards. Each drawing shows a real result from lib/ciphers. */
export function CipherCards() {
  const [box, inView] = useInView<HTMLUListElement>();
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const tick = useTick(inView && !reduced, 900);
  return (
    <section className={styles.ciphers} aria-labelledby="ciphers-title">
      <div className={styles.ciphersHead}>
        <h2 id="ciphers-title" className="title-xl">
          Twelve old ciphers, each doing its trick
        </h2>
        <p>
          GraphLock borrows its ideas from these. By itself, none of them is safe for real secrets. Open a card to try it in
          the lab.
        </p>
      </div>
      <ul ref={box} className={styles.cards}>
        {CIPHERS.map((cipher, i) => {
          const Demo = DEMO[cipher.id];
          const [name, extra] = cipher.name.replace(")", "").split(" (");
          return (
            <li key={cipher.id}>
              <Link href="/lab" onClick={() => useStage.setState({ cipher: cipher.id })} className={styles.card}>
                <svg viewBox="0 0 220 124" aria-hidden="true">
                  <Demo tick={tick + i} />
                </svg>
                <h3>
                  {name}
                  {extra && <small>{extra}</small>}
                </h3>
                <p>{cipher.summary}</p>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
