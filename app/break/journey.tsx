"use client";

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { flushSync } from "react-dom";
import pages from "@/components/pages/pages.module.css";
import { Button, ButtonLink } from "@/components/ui/button";
import { PasswordInput, TextArea, TextButton, TextInput } from "@/components/ui/field";
import { CASES, judge, type Outcome, type Prepared, type Values } from "@/lib/attacks/cases";
import { answerWithin, attack } from "@/lib/attacks/client";
import { PASSWORDS } from "@/lib/attacks/passwords";
import { resultLine } from "@/lib/attacks/result-line";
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
/** `step` is the step that is shown at the moment. */
type Busy = { id: string; progress: Progress | null; step?: number } | null;

const LAST = CASES.length;
/** The name under the hexagon. The two Monoalphabetic ciphers need different ones. */
const SHORT = CASES.map(({ cipher }) => (cipher.id === "monoalphabetic-keyword" ? "Keyword" : cipher.name.split(" (")[0]));
/** Room for the name, the button and the result below the top of a cipher, in pixels. */
const VIEW = 440;
const RESULT_TEXT: Record<Outcome, string> = { broken: "Broken", partial: "Partly read", held: "Not broken" };
const time = (ms: number) => (ms < 0.1 ? "under 0.1 ms" : ms < 1000 ? `${ms.toFixed(1)} ms` : `${(ms / 1000).toFixed(1)} s`);
const percent = (share: number) => `${Math.floor(share * 100)}%`;
const without = <T,>(all: Record<string, T>, id: string) => Object.fromEntries(Object.entries(all).filter(([k]) => k !== id));
/** Encrypts without AES, each time in a fresh worker. This takes 1 to 3 seconds on a laptop. */
const lockText = async (text: string, password: string, signal: AbortSignal) =>
  (await answerWithin(8_000, signal, () => graphLock("encrypt", text, password, false))).token;
/** Time to read a result in "Break all". It is never part of a measured time. */
const READ_MS = 1500;
/** How long each step is shown. The attack itself has already finished then, and its time is measured alone. */
const STEP_MS = 900;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    // The table of GraphLock needs all the room.
    const fits = i < LAST && stop.getBoundingClientRect().top - top.getBoundingClientRect().top + VIEW < room;
    (fits ? top : stop).scrollIntoView({ block: "start", behavior: calm() ? "auto" : "smooth" });
  }

  async function breakOne(index: number, signal: AbortSignal, input: Values) {
    const item = CASES[index];
    const { id, name } = item.cipher;
    setResults((all) => without(all, id));
    const prepared = item.prepare(input);
    setBusy({ id, progress: null });
    const report = await attack(prepared.attack, prepared.loot, (progress) => setBusy({ id, progress }), signal);
    signal.throwIfAborted();
    for (let step = 0; step < item.steps.length && !calm(); step++) {
      setBusy({ id, progress: null, step });
      await wait(STEP_MS, signal);
    }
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
    const lock = (text: string) => lockText(text, password, signal);
    const [token, twin, other] = [await lock(message), await lock(message), await lock(OTHER_MESSAGE)];
    const loot = { token, twin, other, password, known: message.slice(0, Math.floor(message.length / 2)), word: message.slice(0, 20) };
    for (const [step, trial] of TRIALS.entries()) {
      setBusy({ id: "graphlock", progress: null, step });
      const mine = trialLoot(trial, loot);
      const report = await attack(trial.attack, mine, (progress) => setBusy({ id: "graphlock", progress, step }), signal);
      signal.throwIfAborted();
      if (!calm()) await wait(STEP_MS, signal);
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
    const token = await lockText(message, secret, signal);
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
      <div className={styles.onScreen}>
      <BreakRobot mood={mood} />
      <div className={styles.stage}>
        <h1 className="title-xl">Why ciphers fail</h1>
        <p className={pages.lead}>
          Twelve ciphers, twelve real attacks. Each one runs in your browser and sees only what an attacker would see, <strong>never the key</strong>. Every
          weakness shows what a better idea needs, and the last stop is GraphLock. This order teaches the ideas. It is not the historical order.
        </p>
        <div ref={path}>
          <Path stops={stops} at={at} onPick={breakOnly} />
        </div>
        <div className={styles.all}>
          <Button onClick={tour ? stop : breakAll}>{tour ? "Stop" : "Break all"}</Button>
          <Button onClick={reset}>Reset</Button>
          <p>Press a hexagon to break only that cipher. Steps are shown slowly so you can read them. The times are the real attack alone.</p>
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
            <div className={styles.top}>
              <h2 id="stop-title" className="title-xl">
                GraphLock
              </h2>
              <Button look="primary" onClick={testing ? stop : () => breakOnly(LAST)}>
                {testing ? "Stop" : trialList.length === TRIALS.length ? "Attack again" : "Attack GraphLock"}
              </Button>
            </div>
            <div className={styles.slot}>
              {error ? (
                <p role="alert" className={styles.error}>
                  {error}
                </p>
              ) : busy?.id === "graphlock" ? (
                <Meter progress={busy.progress} step={busy.step === undefined ? "Encrypting three messages" : `Attack ${busy.step + 1} of ${TRIALS.length}: ${TRIALS[busy.step].title}`} />
              ) : trialList.length === TRIALS.length ? (
                <div className={styles.verdict} data-outcome={held ? "held" : "broken"}>
                  <b>{held ? "These attacks failed." : "At least one attack found something."}</b>
                  {held && <span>That is a good sign and not a proof. Experts have not reviewed GraphLock, so real use needs AES switched on.</span>}
                </div>
              ) : (
                <p className={styles.idle}>Not attacked yet.</p>
              )}
            </div>
            <table className={styles.why}>
              <thead>
                <tr>
                  <th scope="col">Attack tried</th>
                  <th scope="col">Why it failed here</th>
                </tr>
              </thead>
              <tbody>
                {TRIALS.map((t, i) => (
                  <tr key={t.attack} data-now={(busy?.id === "graphlock" && busy.step === i) || undefined}>
                    <th scope="row">{t.title}</th>
                    <td>{trials[t.attack] && trials[t.attack].outcome !== "held" ? "It found something this time. See below." : t.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className={styles.possible}>Still possible: guessing a weak password.</p>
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
            <h3 className={styles.sub}>What each attack found</h3>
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
            {busy?.id === "guess" && <Meter progress={busy.progress} step="Guessing" />}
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

function Meter({ progress, step }: { progress: Progress | null; step: string }) {
  return (
    <div className={styles.meter}>
      <b>{step}</b>
      <progress aria-label="Attack progress" max={progress?.total ?? 1} value={progress ? progress.done : undefined} />
      <span>
        {progress && `${progress.done} of ${progress.total} ${progress.unit}`} {progress?.text && <code>{progress.text.slice(0, 40)}</code>}
      </span>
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
  const step = busy?.id === cipher.id ? busy.step : undefined;
  return (
    <article ref={ref} aria-labelledby="stop-title" className={styles.stop}>
      <div className={styles.top}>
        <h2 id="stop-title" className="title-xl">
          {cipher.name}
        </h2>
        <Button look="primary" onClick={onBreak}>
          {result ? "Break again" : `Break ${SHORT[index]}`}
        </Button>
      </div>
      <div className={styles.slot}>
        {error ? (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        ) : step !== undefined ? (
          <div className={styles.meter}>
            <b>
              Step {step + 1} of {item.steps.length}
            </b>
            <progress aria-label="Steps shown" max={item.steps.length} value={step + 1} />
            <span>{item.steps[step]}</span>
          </div>
        ) : busy?.id === cipher.id ? (
          <Meter progress={busy.progress} step="Attacking" />
        ) : result ? (
          <Verdict id={cipher.id} result={result} />
        ) : (
          <p className={styles.idle}>Not attacked yet.</p>
        )}
      </div>
      <div className={styles.blocks}>
        <section>
          <h3>How it works</h3>
          <p>{item.works}</p>
        </section>
        <section data-weak="">
          <h3>Weakness</h3>
          <p>{item.weakness}</p>
        </section>
        <section data-how="">
          <h3>How we broke it</h3>
          <ol>
            {item.steps.map((text, i) => (
              <li key={text} data-now={step === i || undefined} aria-current={step === i ? "step" : undefined}>
                {text}
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h3>What we needed next</h3>
          <p>{item.next}</p>
        </section>
      </div>
      {result && <ResultView result={result} noKey={cipher.id === "rot13"} />}
      <p className={styles.intro}>
        <b>What it improved.</b> {item.improved}
      </p>
      {cipher.id === "vic" && <p>This is a simplified teaching version. The attack does not work like this against the real VIC cipher.</p>}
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
        <Button onClick={onNext}>Next: {SHORT[index + 1] ?? "GraphLock"}</Button>
      </div>
    </article>
  );
}

function Verdict({ id, result: { report, outcome, share } }: { id: string; result: Result }) {
  return (
    <section aria-label="Result of the attack" className={styles.verdict} data-outcome={outcome === "held" ? "calm" : "broken"}>
      <b>{RESULT_TEXT[outcome]}</b>
      <span>
        {outcome === "held" ? "The attack did not find the message this time." : resultLine(id, report, share)} The attack took {time(report.ms)}.
      </span>
    </section>
  );
}

function ResultView({ result: { prepared, report, outcome }, noKey }: { result: Result; noKey: boolean }) {
  return (
    <section aria-label="Recovered message" className={styles.result}>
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
      {result ? (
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
      ) : (
        <p>Not run yet.</p>
      )}
    </li>
  );
}

function Summary({ results, trials, guesses }: { results: Record<string, Result>; trials: Record<string, Result>; guesses: Guess[] }) {
  const all = Object.values(trials);
  const done = all.length === TRIALS.length;
  const failed = all.filter((t) => t.outcome === "held").length;
  const rows: { key: string; name: string; flaw: string; how: string; next: string; text?: string; bad?: boolean; ms?: number }[] = [
    ...CASES.map(({ cipher, flaw, attack, next }) => {
      const r = results[cipher.id];
      return {
        key: cipher.id,
        name: cipher.name,
        flaw,
        how: attack,
        next,
        text: r && (r.outcome === "partial" ? `Partly read, ${percent(r.share)}` : RESULT_TEXT[r.outcome]),
        bad: r && r.outcome !== "held",
        ms: r?.report.ms,
      };
    }),
    {
      key: "trials",
      name: "GraphLock",
      flaw: "None found in this test",
      how: "The six attacks above",
      next: "A review by experts",
      text: done ? `${failed} of ${TRIALS.length} attacks failed` : undefined,
      bad: failed < TRIALS.length,
      ms: done ? all.reduce((sum, t) => sum + t.report.ms, 0) : undefined,
    },
    ...[false, true].map((strong) => {
      const g = guesses.find((x) => x.strong === strong);
      return {
        key: String(strong),
        name: "GraphLock",
        flaw: strong ? "None found in this test" : "A weak password can be guessed",
        how: strong ? "Guess a strong password" : "Guess the demo password",
        next: strong ? "A review by experts" : "A strong password",
        text: g && (g.opened ? "Opened" : "Attack failed"),
        bad: g?.opened,
        ms: g?.report.ms,
      };
    }),
  ];
  return (
    <section className={`${pages.band} ${pages.dark} ${styles.summary}`} aria-labelledby="table-title">
      <div className={pages.head}>
        <h2 id="table-title" className="title-xl">
          Summary
        </h2>
        <p>
          The results fill in when you run the attacks. The times come from your device and from the attack alone. This order teaches the ideas. It is not the
          historical order.
        </p>
      </div>
      <table className={styles.table}>
        <thead>
          <tr>
            {["Cipher", "Weakness", "How it broke", "What we needed next", "Time"].map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} data-bad={(r.text && r.bad) || undefined} data-good={(r.text && !r.bad) || undefined}>
              <th scope="row">{r.name}</th>
              <td data-label="Weakness">{r.flaw}</td>
              <td data-label="How">
                {r.how}
                {r.text && <span className={styles.res}>{r.text}</span>}
              </td>
              <td data-label="Next">{r.next}</td>
              <td>{r.ms === undefined ? "Not run yet" : time(r.ms)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.after}>
        <Button look="primary" onClick={() => print()}>
          Print the summary
        </Button>
        <ButtonLink href="/app">Encrypt a message</ButtonLink>
        <ButtonLink href="/lab">Try the ciphers yourself</ButtonLink>
      </div>
    </section>
  );
}
