"use client";

import { useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { useInView } from "@/components/home/sample";
import styles from "@/components/pages/pages.module.css";
import { Button } from "@/components/ui/button";
import { graphLock } from "@/lib/graphlock/client";
import { GraphLockError } from "@/lib/graphlock/errors";

const TEXT = "Meet me at the old library at nine.";
const PASSWORD = "demo-only-password";

const percent = (n: number) => `${(n * 100).toFixed(1)}%`;

/** All tests share one worker. Once a visitor starts one, nothing else may go ahead of the next. */
let chosen = false;

function Test({ title, about, run, auto = false }: {
  title: string;
  about: string;
  run: () => Promise<ReactNode>;
  /** Starts by itself after a moment in view, unless the visitor was first. */
  auto?: boolean;
}) {
  const [box, inView] = useInView<HTMLDivElement>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ReactNode>(null);

  async function start() {
    setBusy(true);
    setResult(null);
    try {
      setResult(await run());
    } catch (e) {
      setResult(e instanceof GraphLockError ? e.message : "The test could not run. Please try again.");
    }
    setBusy(false);
  }

  const first = useEffectEvent(() => {
    if (auto && !chosen && !busy && !result) void start();
  });
  useEffect(() => {
    if (!inView) return;
    const wait = setTimeout(first, 1200);
    return () => clearTimeout(wait);
  }, [inView]);

  return (
    <div ref={box} className="cut flex flex-col gap-4 p-5 sm:p-8">
      <h3 className="title-md">{title}</h3>
      <p className="max-w-[56ch]">{about}</p>
      <div>
        <Button
          onClick={() => {
            chosen = true;
            void start();
          }}
          disabled={busy}>
          {busy ? "Running" : result ? "Run again" : "Run test"}
          <span className="sr-only">: {title}</span>
        </Button>
      </div>
      <div aria-live="polite">{result}</div>
    </div>
  );
}

async function avalanche() {
  const r = await graphLock("avalanche", TEXT, PASSWORD);
  return (
    <>
      <p className="font-display text-[clamp(3.5rem,8vw,7rem)] leading-none font-bold text-paper">{percent(r.average)}</p>
      <p className="mt-3">of the output bits changed on average, over {r.trials} tries with one flipped bit each.</p>
      <div className={styles.meter} role="img" aria-label={`Lowest ${percent(r.min)}, average ${percent(r.average)}, highest ${percent(r.max)}`}>
        <i data-range="" style={{ left: `${r.min * 100}%`, width: `${(r.max - r.min) * 100}%` }} />
        <i style={{ left: `${r.average * 100}%` }} />
        <span style={{ left: `${r.average * 100}%` }}>
          lowest {percent(r.min)}, highest {percent(r.max)}
        </span>
      </div>
      <p className={styles.ticks} aria-hidden="true">
        <span>0%</span>
        <span>50%</span>
        <span>100%</span>
      </p>
      <p className="mt-5">Near 50% is a sign of good mixing. It is not proof of security.</p>
    </>
  );
}

async function randomness() {
  const [a, b] = await Promise.all([1, 2].map(() => graphLock("encrypt", TEXT, PASSWORD, true)));
  return (
    <>
      <p className="mb-2">{a.token === b.token ? "The outputs match. Something is wrong." : "The two outputs are different."}</p>
      {[a, b].map((r, i) => (
        <p key={i} className="mt-1 truncate font-mono text-[15px] text-hot">
          {/* The first 6 characters are the fixed format name, so show what follows. */}
          …{r.token.slice(6, 60)}
        </p>
      ))}
    </>
  );
}

async function tamper() {
  const { token } = await graphLock("encrypt", TEXT, PASSWORD, true);
  const at = Math.floor(token.length / 2);
  const swapped = token[at] === "A" ? "B" : "A";
  try {
    await graphLock("decrypt", token.slice(0, at) + swapped + token.slice(at + 1), PASSWORD);
    return "The change was not noticed. Something is wrong.";
  } catch (e) {
    if (!(e instanceof GraphLockError) || e.code !== "DENIED") throw e;
    return (
      <>
        <p className="font-mono text-[15px] break-all">
          Character {at + 1}: {token[at]} → {swapped}
        </p>
        <p className="mt-2 text-[#ff6b6b]">{e.message}</p>
      </>
    );
  }
}

export function LiveTests() {
  return (
    <div className={styles.tests}>
      <Test
        title="Avalanche"
        about="Flip one bit of the message, keep the same demo key and salt, and count how many GraphLock output bits change."
        run={avalanche}
        auto
      />
      <Test title="Randomness" about="Encrypt the same message twice with the same password and compare." run={randomness} />
      <Test title="Tamper check" about="Change one character of an encrypted message, then try to open it." run={tamper} />
    </div>
  );
}
