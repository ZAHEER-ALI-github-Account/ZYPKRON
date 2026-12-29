import { describe, expect, it } from "vitest";
import { CASES, judge, type Values } from "@/lib/attacks/cases";
import { runAttack } from "@/lib/attacks/run";
import { answerWithin } from "@/lib/attacks/client";
import { resultLine } from "@/lib/attacks/result-line";
import type { Keys } from "@/lib/ciphers";

const caseOf = (id: string) => CASES.find((c) => c.cipher.id === id)!;
async function crack(id: string, key: Keys, values?: Values) {
  const item = caseOf(id);
  const prepared = item.prepare(values ?? item.sample, key);
  // The key itself must never be handed over.
  expect(Object.values(prepared.loot)).not.toContain(Object.values(key)[0]);
  const report = await runAttack(prepared.attack, prepared.loot);
  return { report, prepared, ...judge(report.text, prepared.truth) };
}

describe("attacks on fixed samples", () => {
  it.each<[string, Keys, string]>([
    ["caesar", { shift: "17" }, "Shift 17"],
    ["rot13", {}, "There is no key"],
    ["monoalphabetic-keyword", { keyword: "LANTERN" }, "Keyword LANTER"],
    ["hill", { key: "GYBNQKURP" }, "Matrix GYBNQKURP"],
    ["hill", { key: "HILL" }, "Matrix HILL"],
    ["vigenere", { keyword: "ORANGES" }, "Keyword ORANGES"],
    ["vic", { digits: "0452" }, "Digits 0452"],
    ["rail-fence", { rails: "7" }, "Rail count 7"],
    ["route", { width: "6" }, "Width 6"],
  ])("%s %o gives the whole text and the key", async (id, key, found) => {
    const { report, prepared, outcome } = await crack(id, key);
    expect(report.text).toBe(prepared.truth);
    expect(report.key).toBe(found);
    expect(outcome).toBe("broken");
    if (id !== "rot13") expect(resultLine(id, report, 1)).toContain(found.split(" ").at(-1));
  });

  it("monoalphabetic: the text, and every letter of the key that the text uses", async () => {
    const alphabet = "QWERTYUIOPASDFGHJKLZXCVBNM";
    const { report, prepared } = await crack("monoalphabetic", { alphabet });
    expect(report.text).toBe(prepared.truth);
    expect([...report.key!].every((c, i) => c === "·" || c === alphabet[i])).toBe(true);
  });

  it("homophonic: most of a second message, and no wrong letter", async () => {
    const { report, prepared, share } = await crack("homophonic", { phrase: "copper lantern" });
    expect(share).toBeGreaterThan(0.8);
    expect([...report.text].every((c, i) => c === "·" || c === prepared.truth[i])).toBe(true);
  });

  it("playfair: a part of the text only, no wrong letter, and no key", async () => {
    const { report, prepared, outcome, share } = await crack("playfair", { keyword: "PLAYFAIREXAMPLE" });
    expect(outcome).toBe("partial");
    expect(share).toBeGreaterThan(0.6);
    expect(report.key).toBeNull();
    expect([...report.text].every((c, i) => c === "·" || c === prepared.truth[i])).toBe(true);
  });

  it("vernam: a key used twice shows the other message under the known words", async () => {
    const key = "q7TzR2mK9xVb4LwN8sHd3JgF6pYc1ZtB5vXk0QnM7rWe2UaS9iOf4DhG8jEl";
    const { report, prepared } = await crack("vernam", { key });
    expect([...report.text].every((c, i) => c === "·" || c === prepared.truth[i])).toBe(true);
    expect(report.text).toContain("e old papers and lock t");
  });
});

describe("a silent worker", () => {
  it("is tried once more, and then there is an error instead of endless waiting", async () => {
    const { signal } = new AbortController();
    let calls = 0;
    const silentOnce = () => (++calls === 1 ? new Promise<string>(() => {}) : Promise.resolve("answer"));
    expect(await answerWithin(20, signal, silentOnce)).toBe("answer");
    await expect(answerWithin(20, signal, () => new Promise(() => {}))).rejects.toThrow("did not answer");
  });
});

describe("attacks that cannot work say so", () => {
  it("hill: known text without an inverse", async () => {
    const { report, outcome } = await crack("hill", { key: "HILL" }, caseOf("hill").short);
    expect(outcome).toBe("held");
    expect(report.key).toBeNull();
    expect(report.notes.join()).toContain("no inverse");
  });
  it("short texts are not called broken", async () => {
    for (const [id, key] of [
      ["caesar", { shift: "4" }],
      ["monoalphabetic", { alphabet: "QWERTYUIOPASDFGHJKLZXCVBNM" }],
      ["vigenere", { keyword: "ORANGES" }],
      ["vernam", { key: "q7TzR2mK9xVb4LwN8s" }],
      ["vic", { digits: "710955" }],
    ] as const) {
      expect((await crack(id, key, caseOf(id).short)).outcome, id).toBe("held");
    }
  });
});
