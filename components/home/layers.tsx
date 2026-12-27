"use client";

import { useState } from "react";
import { useMedia } from "@/components/ui/use-media";
import styles from "./home.module.css";
import { useInView, useTick } from "./sample";

const LAYERS = [
  ["PBKDF2", "Turns your password into keys, slowly, so that every guess costs time."],
  ["GraphLock", "Sends the message through six cipher parts, four times, in the order your key chooses."],
  ["AES-256-GCM", "The reviewed layer. It protects the message even if GraphLock has a weakness."],
  ["HMAC-SHA-256", "The seal. If one character is changed, or the password is wrong, nothing opens."],
] as const;

/** Section 6: the four layers, drawn as four hexagons around the real chest core. */
export function Layers() {
  const [box, inView] = useInView<HTMLElement>("-20% 0px");
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const [over, setOver] = useState<number | null>(null);
  const tick = useTick(inView && !reduced && over === null, 2200);
  const active = over ?? tick % LAYERS.length;
  return (
    <section ref={box} className={styles.layers} aria-labelledby="layers-title">
      <div className={styles.crop}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a prepared file that needs no processing */}
        <img src="/robot/robot.webp" alt="The chest core of ZPK-12, a glowing orange hexagon in white armour" loading="lazy" />
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {[13, 21.5, 30, 38.5].map((r, i) => (
            <path key={r} d={`M${50 - r * 0.58} ${50 - r}H${50 + r * 0.58}L${50 + r * 1.02} 50 ${50 + r * 0.58} ${50 + r}H${50 - r * 0.58}L${50 - r * 1.02} 50Z`} data-on={i === active || undefined} />
          ))}
        </svg>
      </div>
      <div className={styles.layersText}>
        <h2 id="layers-title" className="title-xl">
          Four layers around one message
        </h2>
        <ol>
          {LAYERS.map(([name, text], i) => (
            <li key={name} data-on={i === active || undefined} onPointerEnter={() => setOver(i)} onPointerLeave={() => setOver(null)}>
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
