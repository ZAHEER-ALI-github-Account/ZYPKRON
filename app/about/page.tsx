import type { Metadata } from "next";
import { Team } from "@/components/home/closing";
import styles from "@/components/pages/pages.module.css";
import { RobotCrop } from "@/components/pages/robot-crop";
import { ButtonLink } from "@/components/ui/button";
import { FormatView } from "./format-view";
import { LiveTests } from "./live-tests";
import { RobotTour } from "./robot-tour";

export const metadata: Metadata = {
  title: "How it works",
  description: "GraphLock explained step by step, with its message format, honest limits and live tests.",
};

const SOURCES = [
  ["Vigenere, with the Caesar shift", "A different shift per position", "Node V"],
  ["Monoalphabetic with keyword", "Keyed substitution table", "Node K"],
  ["Playfair", "Pair and rectangle rule on a 16x16 grid", "Node P"],
  ["Hill", "2x2 matrix mixing, mod 256", "Node H"],
  ["Rail Fence", "Zigzag reordering, 2 to 7 rails", "Node R"],
  ["Route", "Clockwise spiral reordering, width 3 to 8", "Node O"],
  ["VIC", "Chain addition", "Start of every round"],
  ["Homophonic", "One message, many outputs, through a random salt", "Setup"],
  ["Vernam", "XOR with a keystream", "After the last round"],
];

const LIMITS = [
  ["New and not reviewed", "GraphLock is a study project. No cryptographer has checked it."],
  ["Nothing is hidden", "The algorithm is public. Security depends only on the key, which is Kerckhoffs's principle."],
  ["The path is not the main protection", "12.7 billion path combinations is small next to a 256-bit key."],
  ["AES is the reviewed layer", "If GraphLock has a weakness, AES-256-GCM still protects the message."],
  ["Weak passwords stay weak", "PBKDF2 only slows guessing down. A short password can still be guessed."],
  ["Not a one-time pad", "The Vernam step uses a generated keystream, not a random key as long as the message."],
];

export default function AboutPage() {
  return (
    <>
      <RobotTour>
        <h1 className="title-xl">How a message gets locked</h1>
        <p>
          Each part of ZPK-12 stands for one step. Scroll from the eyes to the armour, and follow a message from your keyboard
          to the finished seal.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/app" look="primary">
            Encrypt a message
          </ButtonLink>
          <ButtonLink href="#tests">Go to the live tests</ButtonLink>
        </div>
      </RobotTour>

      <FormatView />

      <section className={`${styles.band} ${styles.dark}`} aria-labelledby="tests">
        <div className={styles.head}>
          <h2 id="tests" className="title-xl">
            Test it yourself
          </h2>
          <p>These run the real code in your browser, on sample text. Nothing is prepared, so the numbers can differ a little.</p>
        </div>
        <LiveTests />
      </section>

      <section className={`${styles.band} ${styles.split}`} aria-labelledby="sources">
        <RobotCrop x={0.5} y={0.62} width={0.38} alt="The chest, waist and black joints of ZPK-12" />
        <div className={styles.splitText}>
          <h2 id="sources" className="title-xl">
            What came from which cipher
          </h2>
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="sources">
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Cipher</th>
                  <th>Part used</th>
                  <th>Where</th>
                </tr>
              </thead>
              <tbody>
                {SOURCES.map(([cipher, part, where]) => (
                  <tr key={cipher}>
                    <td>{cipher}</td>
                    <td>{part}</td>
                    <td>{where}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-6 max-w-[60ch]">
            ROT-13 and the monoalphabetic cipher without a keyword are in the lab only. ROT-13 has no key, and the second one
            would repeat node K.
          </p>
        </div>
      </section>

      <section className={`${styles.band} ${styles.dark} ${styles.honest}`} aria-labelledby="limits">
        <div>
          <h2 id="limits" className="title-xl">
            Honest limits
          </h2>
          <div className={styles.limits}>
            {LIMITS.map(([name, text]) => (
              <div key={name}>
                <h3>{name}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="title-xl">What is new, and what is not</h2>
          <div className="mt-11 space-y-4">
            <p>
              The classical ciphers are old, and combining them is not a new idea. Published work already{" "}
              <a className={styles.link} href="https://doi.org/10.1051/matecconf/202439201112">
                mixes Caesar, Rail Fence and Vigenere
              </a>
              , and other work{" "}
              <a className={styles.link} href="https://www.jurnal.polgan.ac.id/index.php/jmp/article/download/16545/4264/32752">
                pairs a mod 256 Hill cipher with Rail Fence
              </a>
              . Graph theory has also been used in encryption research.
            </p>
            <p>
              GraphLock&apos;s own design is the specific combination: six cipher parts as graph nodes, two forbidden pairs, a new
              password-chosen path in every round, and VIC chaining between rounds. A short web search found no identical cipher.
            </p>
          </div>
        </div>
      </section>

      <Team />
    </>
  );
}
