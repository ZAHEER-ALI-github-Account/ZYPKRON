"use client";

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { flushSync } from "react-dom";
import pages from "@/components/pages/pages.module.css";
import { Button, ButtonLink } from "@/components/ui/button";
import { PasswordInput, TextArea, TextButton, TextInput } from "@/components/ui/field";
import { CASES, judge, type Outcome, type Prepared, type Values } from "@/lib/attacks/cases";
import { attack } from "@/lib/attacks/client";
import { PASSWORDS } from "@/lib/attacks/passwords";
import type { Report } from "@/lib/attacks/run";
import { OTHER_MESSAGE, TRIAL_MESSAGE, trialLoot, TRIALS, WEAK_PASSWORD } from "@/lib/attacks/trial";
import type { Progress } from "@/lib/attacks/types";
import { graphLock } from "@/lib/graphlock/client";
import { GraphLockError } from "@/lib/graphlock/errors";
import { generatePassword } from "@/lib/password";
import { BreakRobot, type Mood } from "./break-robot";
import styles from "./break.module.css";
import { EvidenceView } from "./evidence";
import { Path, type Mark, type PathStop } from "./path";

interface Result {
  prepared: Prepared;
  report: Report;
  outcome: Outcome;
  share: number;
}
interface Guess {
  password: string;
  strong: boolean;
  report: Report;
  opened: boolean;
}
type Busy = { id: string; progress: Progress | null } | null;

const LAST = CASES.length;
/** The name under the hexagon. The two Monoalphabetic ciphers need different ones. */
const SHORT = CASES.map(({ cipher }) => (cipher.id === "monoalphabetic-keyword" ? "Keyword" : cipher.name.split(" (")[0]));
/** Room for the name, the button and the result below the top of a cipher, in pixels. */
const VIEW = 300;
const RESULT_TEXT: Record<Outcome, string> = { broken: "Broken", partial: "Partly read", held: "Not broken" };
const time = (ms: number) => (ms < 0.1 ? "under 0.1 ms" : ms < 1000 ? `${ms.toFixed(1)} ms` : `${(ms / 1000).toFixed(1)} s`);
const percent = (share: number) => `${Math.floor(share * 100)}%`;
const without = <T,>(all: Record<string, T>, id: string) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== id));
/** Time to read a result in "Break all". It is never part of a measured time. */
const READ_MS = 1500;
const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Stopped", "AbortError"));
    });
  });

export function Journey({ children }: { children: ReactNode }) {
  const [at, setAt] = useState(0);
  const [values, setValues] = useState<Record<string, Values>>(() => Object.fromEntries(CASES.map((c) => [c.cipher.id, c.sample])));
  const [results, setResults] = useState<Record<string, Result>>({});
  const [trials, setTrials] = useState<Record<string, Result>>({});
  const [guesses, setGuesses] = useState<Guess[]>([]);
  const [message, setMessage] = useState(TRIAL_MESSAGE);
  const [password, setPassword] = useState(WEAK_PASSWORD);
  const [busy, setBusy] = useState<Busy>(null);
  const [tour, setTour] = useState(false);
  const [error, setError] = useState("");
  const [news, setNews] = useState("");
  const control = useRef<AbortController | null>(null);
  const path = useRef<HTMLDivElement>(null);
  const article = useRef<HTMLElement>(null);
  useEffect(() => () => control.current?.abort(), []);

  const trialList = Object.values(trials);
  const held = trialList.length === TRIALS.length && trialList.every((t) => t.outcome === "held");
  const markOf = (id: string): Mark => (busy?.id === id ? "running" : (results[id]?.outcome ?? "open"));
  const lockMark: Mark = busy?.id === "graphlock" || busy?.id === "guess" ? "running" : trialList.length < TRIALS.length ? "open" : held ? "held" : "broken";
  const stops: PathStop[] = [
    ...CASES.map(({ cipher, flaw }, i) => ({ name: SHORT[i], label: String(cipher.number), flaw, mark: markOf(cipher.id) })),
    { name: "GraphLock", label: "GL", flaw: "A weak password can be guessed", mark: lockMark },
  ];
  const shown = at < LAST ? results[CASES[at].cipher.id] : undefined;
  const lastGuess = guesses.at(-1);
  const mood: Mood = busy || (at < LAST && (tour || (shown && shown.outcome !== "held"))) || (at === LAST && lastGuess?.opened) ? "attack" : at === LAST && held ? "held" : "calm";

  /** Ends the running job. Nothing of it can appear later, because every step looks at its signal. */
  function cancel() {
    control.current?.abort();
    control.current = null;
    setBusy(null);
    setTour(false);
    setError("");
    // A half finished test of GraphLock says nothing.
    setTrials((t) => (Object.keys(t).length < TRIALS.length ? {} : t));
  }

  /** Starts one job, and ends the one before it. */
  async function start(job: (signal: AbortSignal) => Promise<void>) {
    cancel();
    const mine = (control.current = new AbortController());
    try {
      await job(mine.signal);
    } catch (e) {
      if (mine.signal.aborted) return;
      if (!(e instanceof Error)) throw e;
      setError(e.message);
    }
    if (control.current !== mine) return;
    control.current = null;
    setBusy(null);
    setTour(false);
  }

  /** Opens a cipher and scrolls to it. The hexagons stay in view if there is room for them too. */
  function show(i: number) {
    flushSync(() => setAt(i));
    const [top, stop] = [path.current!, article.current!];
    const room = innerHeight - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
    const fits = stop.getBoundingClientRect().top - top.getBoundingClientRect().top + VIEW < room;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    (fits ? top : stop).scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  }

  async function breakOne(index: number, signal: AbortSignal, input: Values) {
    const item = CASES[index];
    const { id, name } = item.cipher;
    setResults((all) => without(all, id));
    const prepared = item.prepare(input);
    setBusy({ id, progress: null });
    const report = await attack(prepared.attack, prepared.loot, (progress) => setBusy({ id, progress }), signal);
    signal.throwIfAborted();
    const verdict = judge(report.text, prepared.truth);
    setResults((r) => ({ ...r, [id]: { prepared, report, ...verdict } }));
    setNews(`${name}: ${RESULT_TEXT[verdict.outcome].toLowerCase()} in ${time(report.ms)}.`);
    setBusy(null);
  }

  async function runTrials(signal: AbortSignal) {
    if (message.replace(/[^A-Za-z]/g, "").length < 40) throw new GraphLockError("INPUT", "The message needs at least 40 letters, so that the attacks have a fair chance.");
    setTrials({});
    setGuesses([]);
    setBusy({ id: "graphlock", progress: null });
    // AES is off in all of them. Each call makes its own random salt.
    const lock = async (text: string) => (await graphLock("encrypt", text, password, false)).token;
    const [token, twin, other] = [await lock(message), await lock(message), await lock(OTHER_MESSAGE)];
    signal.throwIfAborted();
    const loot = { token, twin, other, password, known: message.slice(0, Math.floor(message.length / 2)), word: message.slice(0, 20) };
    for (const trial of TRIALS) {
      setBusy({ id: "graphlock", progress: null });
      const mine = trialLoot(trial, loot);
      const report = await attack(trial.attack, mine, (progress) => setBusy({ id: "graphlock", progress }), signal);
      signal.throwIfAborted();
      const verdict = judge(report.text, message);
      const leaked = (trial.attack === "reusedPassword" || trial.attack === "changedText") && report.text !== "";
      const outcome: Outcome = leaked ? "partial" : verdict.outcome;
      setTrials((t) => ({ ...t, [trial.attack]: { prepared: { attack: trial.attack, loot: mine, key: "", truth: message, sees: [] }, report, outcome, share: verdict.share } }));
    }
    setNews("GraphLock: all six attacks have finished.");
    setBusy(null);
  }

  async function guess(strong: boolean, signal: AbortSignal) {
    setGuesses((g) => g.filter((x) => x.strong !== strong));
    setBusy({ id: "guess", progress: null });
    const secret = strong ? generatePassword() : password;
    const { token } = await graphLock("encrypt", message, secret, false);
    signal.throwIfAborted();
    const report = await attack("commonPasswords", { token }, (progress) => setBusy({ id: "guess", progress }), signal);
    signal.throwIfAborted();
    const opened = report.text === message;
    setGuesses((g) => [...g.filter((x) => x.strong !== strong), { password: secret, strong, report, opened }]);
    setNews(opened ? "The password was on the list. GraphLock opened." : "No password on the list opened the message.");
    setBusy(null);
  }

  const clear = () => {
    setResults({});
    setTrials({});
    setGuesses([]);
  };
  const breakAll = () => {
    show(0);
    start(async (signal) => {
      setTour(true);
      clear();
      for (let i = 0; i < LAST; i++) {
        setAt(i);
        await breakOne(i, signal, values[CASES[i].cipher.id]);
        await wait(READ_MS, signal);
      }
      setAt(LAST);
      await runTrials(signal);
      await wait(READ_MS, signal);
      await guess(false, signal);
      await wait(READ_MS, signal);
      await guess(true, signal);
    });
  };
  const stop = () => {
    cancel();
    setNews("Stopped.");
  };
  const reset = () => {
    cancel();
    clear();
    setNews("All results are cleared.");
  };
  /** Attacks this one and nothing else. */
  const breakOnly = (i: number) => {
    show(i);
    start(i < LAST ? (signal) => breakOne(i, signal, values[CASES[i].cipher.id]) : runTrials);
  };
  const look = (i: number) => {
    cancel();
    show(i);
  };
  const testing = busy?.id === "graphlock" && !tour;

  return (
    <>
      {/* On phones the robot stays at the top for as long as this part is on the screen. */}
      <div>
      <BreakRobot mood={mood} />
      <div className={styles.stage}>
        <h1 className="title-xl">Why ciphers fail</h1>
        <p className={pages.lead}>
          Twelve ciphers, twelve real attacks. Each one runs in your browser and sees only what an attacker would see, <strong>never the key</strong>. Every
          weakness led to the next idea, and the last stop is GraphLock.
        </p>
        <div ref={path}>
          <Path stops={stops} at={at} onPick={breakOnly} />
        </div>
        <div className={styles.all}>
          <Button onClick={tour ? stop : breakAll}>{tour ? "Stop" : "Break all"}</Button>
          <Button onClick={reset}>Reset</Button>
          <p>Press a hexagon to break only that cipher. Break all goes from 1 to GraphLock, with pauses that are not part of the times.</p>
        </div>
        <p role="status" className="sr-only">
          {news}
        </p>

        {at < LAST ? (
          <Stop
            key={CASES[at].cipher.id}
            ref={article}
            index={at}
            values={values[CASES[at].cipher.id]}
            onChange={(v) => {
              const { id } = CASES[at].cipher;
              cancel();
              setValues((all) => ({ ...all, [id]: v }));
              setResults((all) => without(all, id));
            }}
            result={shown}
            busy={busy}
            locked={tour}
            error={error}
            onBreak={() => breakOnly(at)}
            onNext={() => look(at + 1)}
          />
        ) : (
          <article ref={article} aria-labelledby="stop-title" className={styles.stop}>
            <h2 id="stop-title" className="title-xl">
              GraphLock
            </h2>
            <div className={styles.go}>
              <Button look="primary" onClick={testing ? stop : () => breakOnly(LAST)}>
                {testing ? "Stop" : trialList.length === TRIALS.length ? "Attack again" : "Attack GraphLock"}
              </Button>
            </div>
            {error && (
              <p role="alert" className={styles.error}>
                {error}
              </p>
            )}
            {busy?.id === "graphlock" && <Meter progress={busy.progress} />}
            {trialList.length === TRIALS.length && (
              <div className={styles.verdict} data-outcome={held ? "held" : "broken"}>
                <b>{held ? "These attacks failed." : "At least one attack found something."}</b>
                {held && <span>That is a good sign and not a proof. Experts have not reviewed GraphLock, so real use needs AES switched on.</span>}
              </div>
            )}
            <p className={styles.intro}>
              The same ideas, now against our own cipher. AES is switched off, so the attacks meet only GraphLock and the test is fair.
            </p>
            <fieldset disabled={tour} className={styles.fields}>
              <TextArea
                label="Your message"
                rows={4}
                maxLength={4000}
                value={message}
                onChange={(e) => {
                  cancel();
                  setMessage(e.target.value);
                  setTrials({});
                  setGuesses([]);
                }}
              />
              <PasswordInput
                label="Demo password"
                hint="Do not type a real password here. This one is weak on purpose."
                value={password}
                onChange={(e) => {
                  cancel();
                  setPassword(e.target.value);
                  setTrials({});
                  setGuesses([]);
                }}
              />
            </fieldset>
            <ol className={styles.trials}>
              {TRIALS.map((t) => (
                <TrialItem key={t.attack} trial={t} result={trials[t.attack]} />
              ))}
            </ol>

            <h3 className={styles.sub}>The attack that can work: guessing the password</h3>
            <p>
              GraphLock cannot protect a password that everybody uses. This attack tries {PASSWORDS.length} common passwords, one after the other, at the real
              speed of your device. Each guess has to repeat 600,000 steps.
            </p>
            <div className={styles.row}>
              <Button onClick={() => start((s) => guess(false, s))}>
                Guess the demo password
              </Button>
              <Button onClick={() => start((s) => guess(true, s))}>
                Guess a strong password
              </Button>
            </div>
            {busy?.id === "guess" && <Meter progress={busy.progress} />}
            {guesses.map((g) => (
              <div key={String(g.strong)} className={styles.verdict} data-outcome={g.opened ? "broken" : "held"}>
                <b>{g.opened ? "GraphLock opened." : "This attack failed."}</b>
                <span>
                  {g.opened
                    ? `The password ${g.password} is on the list, so the message was read in ${time(g.report.ms)}. No cipher helps against this. Use a long password that nobody else has.`
                    : `The password ${g.password} is not on the list. ${PASSWORDS.length} guesses took ${time(g.report.ms)}.`}
                </span>
                {g.opened && <pre tabIndex={0} aria-label="Recovered message">{g.report.text}</pre>}
                <span>{g.report.notes.join(" ")}</span>
              </div>
            ))}
            <details className={styles.words}>
              <summary>Show the {PASSWORDS.length} passwords of the list</summary>
              <p>{PASSWORDS.join(", ")}</p>
            </details>
          </article>
        )}
      </div>
      </div>

      {children}
      <Summary results={results} trials={trials} guesses={guesses} />
    </>
  );
}

function Meter({ progress }: { progress: Progress | null }) {
  return (
    <div className={styles.meter}>
      <progress aria-label="Attack progress" max={progress?.total ?? 1} value={progress ? progress.done : undefined} />
      <span>{progress ? `${progress.done} of ${progress.total} ${progress.unit}` : "Starting"}</span>
      {progress?.text && <code>{progress.text.slice(0, 60)}</code>}
    </div>
  );
}

function Stop({ ref, index, values, onChange, result, busy, locked, error, onBreak, onNext }: {
  ref: Ref<HTMLElement>;
  index: number;
  values: Values;
  onChange: (v: Values) => void;
  result?: Result;
  busy: Busy;
  locked: boolean;
  error: string;
  onBreak: () => void;
  onNext: () => void;
}) {
  const item = CASES[index];
  const { cipher } = item;
  return (
    <article ref={ref} aria-labelledby="stop-title" className={styles.stop}>
      <h2 id="stop-title" className="title-xl">
        {cipher.name}
      </h2>
      <div className={styles.go}>
        <Button look="primary" onClick={onBreak}>
          {result ? "Break again" : `Break ${SHORT[index]}`}
        </Button>
      </div>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {busy?.id === cipher.id && <Meter progress={busy.progress} />}
      {result && <ResultView result={result} noKey={cipher.id === "rot13"} />}
      <p className={styles.intro}>
        <b>{item.attack}.</b> {item.method}
      </p>
      {cipher.id === "vic" && <p>This is a simplified teaching version. The attack does not work like this against the real VIC cipher.</p>}
      <dl className={styles.facts}>
        <div>
          <dt>What it improved</dt>
          <dd>{item.improved}</dd>
        </div>
        <div data-weak="">
          <dt>Its weakness</dt>
          <dd>{item.weakness}</dd>
        </div>
      </dl>
      <fieldset disabled={locked} className={styles.fields}>
        {item.fields.map((f, i) => {
          const props = {
            label: f.label,
            value: values[f.id],
            onChange: (e: { target: { value: string } }) => onChange({ ...values, [f.id]: e.target.value }),
            maxLength: 2000,
            action: i === 0 && (
              <span className="flex gap-4">
                <TextButton onClick={() => onChange(item.sample)}>Sample text</TextButton>
                <TextButton onClick={() => onChange(item.short)}>{cipher.id === "hill" ? "Bad known text" : "Very short text"}</TextButton>
              </span>
            ),
          };
          return f.long ? <TextArea key={f.id} rows={3} className="min-h-20" {...props} /> : <TextInput key={f.id} {...props} />;
        })}
      </fieldset>
      {result && <HowView result={result} />}
      <div className={styles.next}>
        <h3>What we needed next</h3>
        <p>{item.next}</p>
        <Button onClick={onNext}>Next: {SHORT[index + 1] ?? "GraphLock"}</Button>
      </div>
    </article>
  );
}

function ResultView({ result: { prepared, report, outcome, share }, noKey }: { result: Result; noKey: boolean }) {
  return (
    <section aria-label="Result of the attack" className={styles.result}>
      <div className={styles.verdict} data-outcome={outcome === "held" ? "calm" : "broken"}>
        <b>{RESULT_TEXT[outcome]}</b>
        <span>
          {outcome === "held"
            ? `The attack did not find the message this time. It took ${time(report.ms)}.`
            : `${percent(share)} of the text is right. The attack took ${time(report.ms)}.`}
          {report.tried && ` Tried: ${report.tried.done} ${report.tried.unit}.`}
        </span>
      </div>
      <h3>{outcome === "held" ? "What the attack answered" : "Recovered text"}</h3>
      <pre tabIndex={0} aria-label="Recovered text" className={styles.text}>
        {report.text || "Nothing"}
      </pre>
      <dl className={styles.keys}>
        <div>
          <dt>Recovered key</dt>
          <dd>{report.key ?? "None"}</dd>
        </div>
        {!noKey && (
          <div>
            <dt>Real key, for comparison</dt>
            <dd>{prepared.key}</dd>
          </div>
        )}
      </dl>
      {report.notes.map((n) => (
        <p key={n}>{n}</p>
      ))}
    </section>
  );
}

function HowView({ result: { prepared, report } }: { result: Result }) {
  return (
    <section aria-label="How the attack worked" className={styles.result}>
      <details>
        <summary>What the attacker had</summary>
        <dl className={styles.sees}>
          {prepared.sees.map(([label, text]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{text}</dd>
            </div>
          ))}
        </dl>
      </details>
      {report.evidence.map((e) => (
        <EvidenceView key={e.title} item={e} />
      ))}
    </section>
  );
}

function TrialItem({ trial, result }: { trial: (typeof TRIALS)[number]; result?: Result }) {
  return (
    <li data-done={result ? result.outcome : undefined}>
      <h3>{trial.title}</h3>
      <p className={styles.like}>
        {trial.like}. The attacker has: {trial.given.charAt(0).toLowerCase() + trial.given.slice(1)}.
      </p>
      {result && (
        <>
          <p className={styles.outcome}>
            <b>{result.outcome === "held" ? "Failed" : "Found something"}</b> after {time(result.report.ms)}
          </p>
          {result.report.evidence.map((e) => (
            <EvidenceView key={e.title} item={e} />
          ))}
          {result.report.notes.map((n) => (
            <p key={n}>{n}</p>
          ))}
        </>
      )}
      <p className={styles.why}>
        <b>{trial.part}</b> {trial.why}
      </p>
    </li>
  );
}

function Summary({ results, trials, guesses }: { results: Record<string, Result>; trials: Record<string, Result>; guesses: Guess[] }) {
  const rows = [
    ...CASES.map(({ cipher, flaw, attack }) => {
      const r = results[cipher.id];
      const text = r && (r.outcome === "partial" ? `Partly read, ${percent(r.share)}` : RESULT_TEXT[r.outcome]);
      return { key: cipher.id, name: cipher.name, flaw, attack, text, bad: r && r.outcome !== "held", ms: r?.report.ms };
    }),
    ...TRIALS.map((t) => {
      const r = trials[t.attack];
      return { key: t.attack, name: "GraphLock", flaw: "None found here", attack: t.title, text: r && (r.outcome === "held" ? "Attack failed" : "Found something"), bad: r && r.outcome !== "held", ms: r?.report.ms };
    }),
    ...[false, true].map((strong) => {
      const g = guesses.find((x) => x.strong === strong);
      return {
        key: String(strong),
        name: "GraphLock",
        flaw: strong ? "None found here" : "A weak password",
        attack: strong ? "Guess a strong password" : "Guess the demo password",
        text: g && (g.opened ? "Opened" : "Attack failed"),
        bad: g?.opened,
        ms: g?.report.ms,
      };
    }),
  ];
  return (
    <section className={`${pages.band} ${pages.dark}`} aria-labelledby="table-title">
      <div className={pages.head}>
        <h2 id="table-title" className="title-xl">
          All results in one table
        </h2>
        <p>The rows fill in when you run the attacks above. The times come from your device and from the attack alone.</p>
      </div>
      <table className={styles.table}>
        <thead>
          <tr>
            {["Cipher", "Weakness", "Attack", "Result", "Time"].map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} data-bad={r.bad || undefined} data-good={(r.text && !r.bad) || undefined}>
              <th scope="row">{r.name}</th>
              <td data-label="Weakness">{r.flaw}</td>
              <td data-label="Attack">{r.attack}</td>
              <td className={styles.res}>{r.text ?? "Not run yet"}</td>
              <td>{r.ms === undefined ? "" : time(r.ms)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-12 flex flex-wrap gap-3">
        <ButtonLink href="/app" look="primary">
          Encrypt a message
        </ButtonLink>
        <ButtonLink href="/lab">Try the ciphers yourself</ButtonLink>
      </div>
    </section>
  );
}
