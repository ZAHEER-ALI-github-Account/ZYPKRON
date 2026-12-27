"use client";

import { useEffect, useRef, useState } from "react";
import { RobotSide } from "@/components/robot/robot-side";
import { playSequence, stopSequence, useStage } from "@/components/three/stage-store";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { PasswordInput, Segmented, Switch, TextArea, TextButton } from "@/components/ui/field";
import { Paths } from "@/components/ui/paths";
import { SequenceBar } from "@/components/ui/sequence-bar";
import { graphLock } from "@/lib/graphlock/client";
import { MAX_CIPHERTEXT_CHARS } from "@/lib/graphlock/envelope";
import { GraphLockError } from "@/lib/graphlock/errors";
import type { Path } from "@/lib/graphlock/graph";
import { generatePassword, passwordStrength } from "@/lib/password";
import { deniedSequence, sequenceFor } from "@/lib/sequence";

type Mode = "encrypt" | "decrypt";
type Outcome =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "done"; mode: Mode; output: string; paths: Path[]; aes: boolean }
  | { kind: "error"; message: string; denied: boolean };

const MODES = [
  { value: "encrypt", label: "Encrypt" },
  { value: "decrypt", label: "Decrypt" },
] as const;

const BARS = ["bg-alarm", "bg-hot", "bg-hot", "bg-paper"];

function StrengthHint({ password }: { password: string }) {
  if (!password) return <>At least 8 characters. There is no way to recover a lost password.</>;
  const { level, hint } = passwordStrength(password);
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="flex gap-1">
        {BARS.map((_, i) => (
          <span key={i} className={`h-1 w-5 ${i <= level ? BARS[level] : "bg-edge"}`} />
        ))}
      </span>
      {hint}
    </span>
  );
}

function download(text: string, mode: Mode) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = mode === "encrypt" ? "zypkron-encrypted.txt" : "zypkron-message.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function CipherConsole() {
  const [mode, setMode] = useState<Mode>("encrypt");
  const [text, setText] = useState("");
  const [password, setPassword] = useState("");
  const [aes, setAes] = useState(true);
  const [outcome, setOutcome] = useState<Outcome>({ kind: "idle" });
  const runId = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);
  const encrypting = mode === "encrypt";
  const [typing, setTyping] = useState(false);
  const playing = useStage((s) => s.playing);
  const instant = useStage((s) => s.instant);

  // The robot shows what is really happening, and never the message itself.
  useEffect(() => {
    const robot = () => {
      if (playing?.trace) return playing.mode === "encrypt" ? "encrypting" : "decrypting";
      if (outcome.kind === "busy") return encrypting ? "encrypting" : "decrypting";
      if (outcome.kind === "done") return outcome.mode === "encrypt" ? "locked" : "unlocked";
      if (outcome.kind === "error" && outcome.denied) return "denied";
      return typing ? "listening" : "idle";
    };
    useStage.setState({ robot: robot() });
  }, [outcome, encrypting, typing, playing]);
  useEffect(
    () => () => {
      stopSequence();
      useStage.setState({ robot: "idle" });
    },
    [],
  );

  function reset(next: Outcome = { kind: "idle" }) {
    runId.current++;
    stopSequence();
    setOutcome(next);
  }

  function switchMode(next: Mode, nextText = "") {
    reset();
    setMode(next);
    setText(nextText);
  }

  async function submit(event: React.SubmitEvent) {
    event.preventDefault();
    const id = ++runId.current;
    stopSequence();
    setOutcome({ kind: "busy" });
    let next: Outcome;
    let animate = () => {};
    try {
      if (encrypting) {
        const r = await graphLock("encrypt", text, password, aes);
        next = { kind: "done", mode, output: r.token, paths: r.paths, aes };
        animate = () => playSequence(sequenceFor(r.trace), text);
      } else {
        const r = await graphLock("decrypt", text, password);
        next = { kind: "done", mode, output: r.text, paths: r.paths, aes: r.aes };
        animate = () => playSequence(sequenceFor(r.trace), r.text);
      }
    } catch (error) {
      const known = error instanceof GraphLockError;
      next = {
        kind: "error",
        denied: known && error.code === "DENIED",
        message: known ? error.message : "Something went wrong. Please try again.",
      };
      if (next.denied) animate = () => playSequence(deniedSequence());
    }
    if (id !== runId.current) return;
    // The result goes on the page first. The animation only plays next to it.
    setOutcome(next);
    animate();
  }

  async function openFile(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_CIPHERTEXT_CHARS) {
      reset({ kind: "error", denied: false, message: "This file is too large. The limit is 256 KB." });
      return;
    }
    reset();
    setText(await file.text());
  }

  return (
    <div className="mx-auto max-w-[1520px] px-4 pt-24 pb-20 sm:px-8 lg:pt-32">
      <RobotSide />
      <div className="lg:w-[52%] lg:max-w-2xl">
        <h1 className="title-xl">{encrypting ? "Encrypt a message" : "Open a message"}</h1>
        <p className="mt-3 mb-7 max-w-lg text-soft">
          {encrypting
            ? "The other person needs the encrypted text and the same password to read it."
            : "Paste the encrypted text and enter the password that locked it."}
        </p>

        <form
          onSubmit={submit}
          onFocus={() => setTyping(true)}
          onBlur={() => setTyping(false)}
          className="space-y-5">
          <Segmented legend="Mode" options={MODES} value={mode} onChange={(m) => switchMode(m)} />
          <TextArea
            label={encrypting ? "Message" : "Encrypted text"}
            mono={!encrypting}
            rows={encrypting ? 5 : 6}
            value={text}
            spellCheck={encrypting}
            placeholder={encrypting ? "Write in any language" : "Starts with WlBLM"}
            required={!encrypting}
            data-glyph-source=""
            onChange={(e) => setText(e.target.value)}
            action={<TextButton onClick={() => fileInput.current?.click()}>Open file</TextButton>}
          />
          <input
            ref={fileInput}
            type="file"
            accept=".txt,text/plain"
            aria-label="Open a text file"
            tabIndex={-1}
            className="hidden"
            onChange={(e) => {
              void openFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <PasswordInput
            label="Password"
            value={password}
            required
            autoComplete={encrypting ? "new-password" : "off"}
            onChange={(e) => setPassword(e.target.value)}
            hint={encrypting ? <StrengthHint password={password} /> : undefined}
            action={
              encrypting && (
                <TextButton onClick={() => setPassword(generatePassword())}>
                  Generate<span className="max-xs:sr-only"> strong password</span>
                </TextButton>
              )
            }
          />
          {encrypting && (
            <Switch
              label="Add AES-256-GCM"
              hint="Recommended. It protects the message even if GraphLock has a weakness."
              checked={aes}
              onChange={setAes}
            />
          )}
          <Switch
            label="Instant mode"
            hint="Shows the result without the robot animation."
            checked={instant}
            onChange={(on) => {
              useStage.setState({ instant: on });
              if (on) stopSequence();
            }}
          />
          <div className="flex flex-wrap gap-3 pt-1">
            <Button type="submit" look="primary" disabled={outcome.kind === "busy"} className="min-w-36">
              {outcome.kind === "busy" ? "Working" : encrypting ? "Encrypt" : "Decrypt"}
            </Button>
            <Button
              onClick={() => {
                reset();
                setText("");
                setPassword("");
                setAes(true);
              }}
            >
              Clear all
            </Button>
          </div>
        </form>

        <SequenceBar />
        <div role="status" className="sr-only">
          {outcome.kind === "busy" && "Working"}
          {outcome.kind === "done" && (outcome.mode === "encrypt" ? "Message encrypted." : "Message decrypted.")}
        </div>
        {outcome.kind === "error" && (
          <div role="alert" className="cut mt-8 p-5 [--edge:var(--color-alarm)]">
            {outcome.denied && <p className="mb-1 font-display text-[#ff6b6b]">ACCESS DENIED</p>}
            <p>{outcome.message}</p>
          </div>
        )}
        {outcome.kind === "done" && (
          <section aria-labelledby="result-title" className="cut mt-8 space-y-5 p-5 sm:p-6">
            <h2 id="result-title" className="title-md">
              {outcome.mode === "encrypt" ? "Encrypted text" : "Your message"}
            </h2>
            <output
              data-testid="result"
              data-glyph-target=""
              dir="auto"
              // Long results scroll, so the box must be reachable by keyboard.
              tabIndex={0}
              className={`block max-h-72 overflow-y-auto border border-edge bg-low p-4 whitespace-pre-wrap ${outcome.mode === "encrypt" ? "font-mono text-sm break-all text-hot" : "wrap-anywhere"}`}
            >
              {outcome.output || <span className="text-soft">This message is empty.</span>}
            </output>
            <div className="flex flex-wrap gap-3">
              <CopyButton text={outcome.output} />
              <Button onClick={() => download(outcome.output, outcome.mode)}>Download .txt</Button>
              {outcome.mode === "encrypt" && (
                <Button onClick={() => switchMode("decrypt", outcome.output)}>Try decrypting it</Button>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-medium">Paths chosen by this password and salt</h3>
              <Paths paths={outcome.paths} />
              <p className="mt-2 text-sm text-soft">
                {outcome.mode === "encrypt"
                  ? "Encrypt again and the paths change, because every message gets a new salt."
                  : "Decryption follows the same paths backwards, from round 4 to round 1."}
                {!outcome.aes && " AES-256-GCM is off for this message."}
              </p>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
