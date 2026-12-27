"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { graphLock } from "@/lib/graphlock/client";
import { GraphLockError } from "@/lib/graphlock/errors";

const TEXT = "Meet me at the old library at nine.";
const PASSWORD = "demo-only-password";

const percent = (n: number) => `${(n * 100).toFixed(1)}%`;

function Test({ title, about, run }: { title: string; about: string; run: () => Promise<ReactNode> }) {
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

  return (
    <div className="cut flex flex-col gap-4 p-5 sm:p-6">
      <h3 className="title-md">{title}</h3>
      <p className="text-ash">{about}</p>
      <div>
        <Button onClick={start} disabled={busy}>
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
      <p className="font-display text-3xl text-copper">{percent(r.average)}</p>
      <p className="mt-2 text-sm">
        of output bits changed on average, over {r.trials} single-bit changes. The lowest was{" "}
        {percent(r.min)} and the highest was {percent(r.max)}.
      </p>
      <p className="mt-2 text-sm text-ash">Near 50% is a sign of good mixing. It is not proof of security.</p>
    </>
  );
}

async function randomness() {
  const [a, b] = await Promise.all([1, 2].map(() => graphLock("encrypt", TEXT, PASSWORD, true)));
  return (
    <>
      <p className="mb-2 text-sm">{a.token === b.token ? "The outputs match. Something is wrong." : "The two outputs are different."}</p>
      {[a, b].map((r, i) => (
        <p key={i} className="mt-1 truncate font-mono text-sm text-copper">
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
        <p className="font-mono text-sm break-all">
          Character {at + 1}: {token[at]} → {swapped}
        </p>
        <p className="mt-2 text-sm text-[#ff6b6b]">{e.message}</p>
      </>
    );
  }
}

export function LiveTests() {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Test
        title="Avalanche"
        about="Flip one bit of the message, keep the same demo key and salt, and count how many GraphLock output bits change."
        run={avalanche}
      />
      <Test title="Randomness" about="Encrypt the same message twice with the same password and compare." run={randomness} />
      <Test title="Tamper check" about="Change one character of an encrypted message, then try to open it." run={tamper} />
    </div>
  );
}
