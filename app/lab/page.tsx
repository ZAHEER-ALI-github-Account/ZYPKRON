import type { Metadata } from "next";
import styles from "@/components/pages/pages.module.css";
import { ButtonLink } from "@/components/ui/button";
import { CIPHERS } from "@/lib/ciphers";
import { CipherLab } from "./cipher-lab";

export const metadata: Metadata = {
  title: "Cipher lab",
  description: "Try 12 classical ciphers one by one, with keys, steps and known weaknesses.",
};

/** What each cipher does to a letter, where its idea lives in GraphLock, and if it is used there. */
const FATE: Record<string, [does: string, used: boolean]> = {
  caesar: ["Changes letters", true],
  rot13: ["Changes letters", false],
  monoalphabetic: ["Changes letters", false],
  "monoalphabetic-keyword": ["Changes letters", true],
  homophonic: ["Changes letters to numbers", true],
  playfair: ["Changes pairs of letters", true],
  hill: ["Mixes blocks of letters", true],
  vigenere: ["Changes letters", true],
  vernam: ["Changes bits", true],
  vic: ["Changes letters to digits, then adds", true],
  "rail-fence": ["Moves letters", true],
  route: ["Moves letters", true],
};

export default function LabPage() {
  return (
    <>
      <CipherLab />
      <section className={`${styles.band} ${styles.dark}`} aria-labelledby="fate-title">
        <div className={styles.head}>
          <h2 id="fate-title" className="title-xl">
            Where the twelve ended up
          </h2>
          <p>
            Ten of them gave GraphLock an idea, marked in orange. Two did not: one has no key, and the other would repeat a
            part that is already there.
          </p>
        </div>
        <ol className={styles.fate}>
          {CIPHERS.map((c) => {
            const [name, extra] = c.name.replace(")", "").split(" (");
            const [does, used] = FATE[c.id];
            return (
              <li key={c.id} data-used={used || undefined}>
                <span className={styles.hex}>{String(c.number).padStart(2, "0")}</span>
                <b>
                  {name}
                  {extra && <small>{extra}</small>}
                </b>
                <span>{does}</span>
                <span>{c.graphlock}</span>
              </li>
            );
          })}
        </ol>
        <div className="mt-12 flex flex-wrap gap-3">
          <ButtonLink href="/visualize" look="primary">
            See them work together
          </ButtonLink>
          <ButtonLink href="/about">Read how it works</ButtonLink>
        </div>
      </section>
    </>
  );
}
