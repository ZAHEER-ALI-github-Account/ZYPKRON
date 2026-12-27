import { beforeAll, describe, expect, it } from "vitest";
import { decryptWithTrace, encryptWithTrace } from "@/lib/graphlock/envelope";
import type { Trace } from "@/lib/graphlock/trace";
import { deniedSequence, momentAt, sequenceFor, type BeatKind, type Sequence } from "@/lib/sequence";

/** Plays a sequence at 240 frames per second and lists what is on screen, without repeats. */
function play(sequence: Sequence) {
  const kinds: BeatKind[] = [];
  const steps: string[] = [];
  for (let t = 0; t < sequence.duration; t += 1 / 240) {
    const m = momentAt(sequence, t)!;
    if (kinds.at(-1) !== m.beat.kind) kinds.push(m.beat.kind);
    const name = m.step && `${m.step.round}${m.step.step}`;
    if (name && steps.at(-1) !== name) steps.push(name);
  }
  return { kinds, steps };
}
const names = (trace: Trace) => trace.steps.map((s) => `${s.round}${s.step}`);

describe("robot animation", () => {
  let encrypted: Trace;
  let decrypted: Trace;
  let plain: Trace;
  beforeAll(async () => {
    const e = await encryptWithTrace("follow the real path", "sequence-password", true);
    encrypted = e.trace;
    decrypted = (await decryptWithTrace(e.token, "sequence-password")).trace;
    plain = (await encryptWithTrace("no outer layer", "sequence-password", false)).trace;
  });

  it("shows every step of the real encryption trace, in order", () => {
    const { kinds, steps } = play(sequenceFor(encrypted));
    expect(steps).toEqual(names(encrypted));
    expect(kinds).toEqual(["lift", "open", "step", "shell", "lock", "return"]);
    encrypted.paths.forEach((path, round) => {
      expect(steps.filter((s) => s.startsWith(`${round}`) && !s.includes("VIC"))).toEqual(path.map((n) => `${round}${n}`));
    });
  });

  it("shows the real reverse order when decrypting", () => {
    const { kinds, steps } = play(sequenceFor(decrypted));
    expect(steps).toEqual(names(encrypted).reverse());
    expect(kinds).toEqual(["lift", "open", "shell", "step", "lock", "emerge"]);
  });

  it("leaves the AES shell out when AES is off", () => {
    const sequence = sequenceFor(plain);
    expect(play(sequence).kinds).toEqual(["lift", "open", "step", "lock", "return"]);
    for (let t = 0; t < sequence.duration; t += 0.05) expect(momentAt(sequence, t)!.shell).toBe(0);
  });

  it("follows a different path for a different trace", () => {
    expect(play(sequenceFor(plain)).steps).toEqual(names(plain));
    expect(names(plain)).not.toEqual(names(encrypted));
  });

  it("lasts about 6 seconds and ends with the chest closed", () => {
    for (const trace of [encrypted, decrypted, plain]) {
      const s = sequenceFor(trace);
      expect(s.duration).toBeGreaterThan(5);
      expect(s.duration).toBeLessThan(6.6);
      expect(momentAt(s, s.duration - 1e-6)!.open).toBeLessThan(0.01);
      expect(momentAt(s, s.duration - 1e-6)!.near).toBeLessThan(0.01);
      expect(momentAt(s, s.duration)).toBeNull();
    }
  });

  it("keeps the chest fully open and the camera near for every cipher step", () => {
    for (const trace of [encrypted, decrypted, plain]) {
      const s = sequenceFor(trace);
      for (const b of s.beats.filter((b) => b.kind === "step")) {
        const m = momentAt(s, b.start + b.duration / 2)!;
        expect([m.open, m.near]).toEqual([1, 1]);
      }
    }
  });

  it("denied: shows no decryption step, because nothing was decrypted", () => {
    const { kinds, steps } = play(deniedSequence());
    expect(steps).toEqual([]);
    expect(kinds).toEqual(["lift", "probe", "slam", "hold"]);
  });
});
