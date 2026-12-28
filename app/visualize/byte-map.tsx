import styles from "@/components/pages/pages.module.css";
import { ROUNDS } from "@/lib/graphlock/graph";
import type { Trace } from "@/lib/graphlock/trace";
import { CIPHER_NAME } from "@/lib/steps";

const hex = (b: number) => b.toString(16).padStart(2, "0");
/** Dark for 00 and bright orange for ff. */
const shade = (b: number) => 0.1 + (b / 255) * 0.9;

function Cells({ bytes }: { bytes: ArrayLike<number> }) {
  return (
    <span className={`${styles.cells} ${styles.onDark}`} aria-hidden="true">
      {Array.from(bytes, (b, i) => (
        <i key={i} title={`Byte ${i + 1}: ${hex(b)}`} style={{ opacity: shade(b) }} />
      ))}
    </span>
  );
}

/** Every byte after every step. Order and repeats are easy to see at the start, and gone soon after. */
export function ByteMap({ trace, index, onChoose }: { trace: Trace | null; index: number; onChoose: (index: number) => void }) {
  return (
    <section className={styles.band} aria-labelledby="bytes-title">
      <div className={styles.head}>
        <h2 id="bytes-title" className="title-xl">
          What 29 steps do to the bytes
        </h2>
        <p>
          Each square is one byte of the sample message, and a brighter square is a higher value. Rail Fence and Route only
          move squares. The other parts change them. Choose a row to open that step in the player.
        </p>
      </div>
      <div className="mb-10 max-w-md">
        <p className="mb-2 text-[15px]">The message before the first step, with its filler bytes</p>
        {trace && <Cells bytes={trace.start} />}
      </div>
      <div className={styles.rounds}>
        {Array.from({ length: ROUNDS }, (_, r) => (
          <div key={r}>
            <h3>Round {r + 1}</h3>
            {trace?.steps.map((s, i) => {
              // The keystream runs once, after round 4, and has its own row at the end of the last column.
              if (Math.min(s.round, ROUNDS - 1) !== r) return null;
              const before = i ? trace.steps[i - 1].bytes : trace.start;
              const changed = s.bytes.reduce((n, b, k) => n + Number(b !== before[k]), 0);
              return (
                <button key={i} type="button" className={styles.strip} aria-pressed={i === index} onClick={() => onChoose(i)}>
                  <span>
                    <b>{CIPHER_NAME[s.step]}</b>
                    <span>
                      {changed} of {s.bytes.length} differ
                    </span>
                  </span>
                  <Cells bytes={s.bytes} />
                </button>
              );
            })}
          </div>
        ))}
      </div>
      <div className={styles.scale}>
        <span>00</span>
        <Cells bytes={Array.from({ length: 16 }, (_, i) => i * 17)} />
        <span>ff</span>
      </div>
    </section>
  );
}
