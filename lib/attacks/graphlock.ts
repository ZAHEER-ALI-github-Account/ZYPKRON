/** The same attacks against GraphLock, with AES switched off. They see the whole encrypted text, and no key. */
import { concat, fromBase64Url, toBase64Url, utf8 } from "@/lib/graphlock/bytes";
import { decryptMessage } from "@/lib/graphlock/envelope";
import { GraphLockError } from "@/lib/graphlock/errors";
import { dragWord } from "./classical";
import { coincidence } from "./english";
import { invertMatrix, multiply } from "./matrix";
import { PASSWORDS } from "./passwords";
import type { Attack, Finding } from "./types";

/** Header without AES: "ZPK1", one flag byte and the 16-byte salt. The seal has 32 bytes. */
const HEADER = 21;
const SEAL = 32;
export const bodyOf = (token: string) => fromBase64Url(token)!.slice(HEADER, -SEAL);

const nothing = (evidence: Finding["evidence"], ...notes: string[]): Finding => ({ text: "", key: null, evidence, notes });
const readable = (b: number) => b === 10 || (b >= 32 && b < 127);
const show = (bytes: Uint8Array) => Array.from(bytes, (b) => (readable(b) && b !== 10 ? String.fromCharCode(b) : "·")).join("");
const percent = (n: number) => `${(n * 100).toFixed(1)}%`;

/** As Caesar, but for bytes. */
export const byteShifts: Attack = ({ token }, report) => {
  const body = bodyOf(token);
  const all = Array.from({ length: 255 }, (_, i) => {
    const out = body.map((b) => b - i - 1);
    report({ done: i + 1, total: 255, unit: "shifts" });
    return { shift: i + 1, out, share: out.filter(readable).length / out.length };
  }).sort((a, b) => b.share - a.share);
  const [best] = all;
  const rows = all.slice(0, 5).map((t) => ({ label: String(t.shift), text: `${show(t.out.subarray(0, 32))}  (${percent(t.share)} readable signs)` }));
  const evidence: Finding["evidence"] = [{ kind: "tries", title: "The five best of 255 shifts", rows, more: 250 }];
  if (best.share < 0.98) return nothing(evidence, `No shift gives readable text. The best one has ${percent(best.share)} readable signs, and real text has 100%.`);
  return { text: show(best.out), key: `Shift ${best.shift}`, evidence, notes: [] };
};

/** Bytes of English text, from the most common one down. */
const COMMON = " etaonhisrdlumwcfgypb,.vkETAIOWHSxMNBjCqz";

export const byteFrequency: Attack = ({ token }, report) => {
  const body = bodyOf(token);
  const counts = new Array<number>(256).fill(0);
  body.forEach((b) => counts[b]++);
  const order = counts.map((n, b) => [n, b]).sort((a, b) => b[0] - a[0]);
  const map = new Map(order.map(([, b], rank) => [b, COMMON[rank] ?? "·"]));
  report({ done: 256, total: 256, unit: "byte values" });
  const text = Array.from(body, (b) => map.get(b)).join("");
  return {
    text,
    key: null,
    evidence: [
      {
        kind: "lines",
        title: "The most common bytes",
        lines: [
          `Different values:  ${counts.filter((n) => n > 0).length} of 256`,
          `Most common byte:  ${percent(order[0][0] / body.length)} (the space in English: about 17%)`,
        ],
      },
    ],
    notes: ["The counts are flat, so the most common byte is only an accident. It does not stand for the space or for E."],
  };
};

export const byteKeyLength: Attack = ({ token }, report) => {
  const body = bodyOf(token);
  const bars = Array.from({ length: 24 }, (_, i) => {
    const size = i + 1;
    let sum = 0;
    for (let at = 0; at < size; at++) {
      const counts = new Array<number>(256).fill(0);
      for (let k = at; k < body.length; k += size) counts[body[k]]++;
      sum += coincidence(counts);
    }
    report({ done: size, total: 24, unit: "key lengths" });
    return { label: String(size), value: sum / size };
  });
  const best = bars.reduce((a, b) => (b.value > a.value ? b : a));
  const evidence: Finding["evidence"] = [
    { kind: "bars", title: "Index of coincidence for each key length", label: "Key length", bars: bars.map((b) => ({ ...b, on: b === best })), line: { value: 0.066, label: "English" } },
  ];
  return nothing(evidence, `No key length stands out. The highest value is ${best.value.toFixed(4)}. Random bytes give about 0.0039, and English text about 0.066.`);
};

export const linearSolve: Attack = ({ token, known }, report) => {
  const body = bodyOf(token);
  const plain = utf8(known);
  const lines: string[] = [];
  for (const size of [2, 3, 4]) {
    const n = Math.floor(Math.min(plain.length, body.length) / size);
    const column = (text: Uint8Array, i: number) => Array.from(text.subarray(i * size, (i + 1) * size), (v) => [v]);
    const join = (text: Uint8Array, at: number) => Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => text[(at + c) * size + r]));
    let at = 0;
    let inverse = null;
    for (; at + size <= n && !inverse; at++) inverse = invertMatrix(join(plain, at), 256);
    report({ done: size - 1, total: 3, unit: "matrix sizes" });
    if (!inverse) {
      lines.push(`${size}x${size}: the known text gives no inverse mod 256.`);
      continue;
    }
    at--;
    const K = multiply(join(body, at), inverse, 256);
    // The blocks that the matrix was made from fit always, so only the others count.
    const others = Array.from({ length: n }, (_, i) => i).filter((i) => i < at || i >= at + size);
    const fits = others.filter((i) => {
      const want = column(body, i);
      return multiply(K, column(plain, i), 256).every(([v], r) => v === want[r][0]);
    }).length;
    lines.push(`${size}x${size}: solved from ${size} known blocks. It fits ${fits} of the ${others.length} other known blocks.`);
    const back = invertMatrix(K, 256);
    if (others.length > 2 && fits === others.length && back) {
      const out = Array.from({ length: Math.floor(body.length / size) }, (_, i) => multiply(back, column(body, i), 256).map(([v]) => v)).flat();
      return { text: show(Uint8Array.from(out)), key: `Matrix ${K.flat().join(" ")}`, evidence: [{ kind: "lines", title: "Solving for a matrix", lines }], notes: [] };
    }
  }
  return nothing([{ kind: "lines", title: "Solving for a matrix", lines }], `The attacker knew ${plain.length} bytes of the message. A matrix from one part of it does not fit the other parts.`);
};

export const reusedPassword: Attack = ({ token, twin, other, word }, report) => {
  const [a, b, c] = [bodyOf(token), bodyOf(twin), bodyOf(other)];
  const equal = a.filter((v, i) => v === b[i]).length;
  const { found, places } = dragWord(a, c, word, report);
  const evidence: Finding["evidence"] = [
    {
      kind: "lines",
      title: "Three messages, one password",
      lines: [
        `The same message twice:  ${equal} of ${a.length} bytes are equal. By accident it would be about ${(a.length / 256).toFixed(1)}.`,
        `Known words in every place:  ${found.length} of ${places} places give readable text.`,
      ],
    },
  ];
  if (!found.length) return nothing(evidence, "The key does not cancel out, because each message has its own random salt, and so its own keys.");
  return { text: found[0].text, key: null, evidence, notes: [] };
};

/** The receiver has the right password here. Only one bit of the text was changed on the way. */
export const changedText: Attack = async ({ token, password }, report) => {
  const blob = fromBase64Url(token)!;
  const places = [["salt", 8], ["message", HEADER + 5], ["seal", blob.length - 9]] as const;
  const lines: string[] = [];
  let text = "";
  for (const [i, [name, at]] of places.entries()) {
    const changed = concat(blob);
    changed[at] ^= 1;
    try {
      text = (await decryptMessage(toBase64Url(changed), password)).text;
      lines.push(`One bit in the ${name}: it opened.`);
    } catch (e) {
      if (!(e instanceof GraphLockError)) throw e;
      lines.push(`One bit in the ${name}: ${e.message}`);
    }
    report({ done: i + 1, total: places.length, unit: "changes" });
  }
  return { text, key: null, evidence: [{ kind: "lines", title: "The right password, but a changed text", lines }], notes: [] };
};

/** Tries common passwords at the real speed of this computer. */
export const commonPasswords: Attack = async ({ token }, report) => {
  const begin = performance.now();
  for (const [i, password] of PASSWORDS.entries()) {
    try {
      const { text } = await decryptMessage(token, password);
      report({ done: i + 1, total: PASSWORDS.length, unit: "passwords" });
      return { text, key: `Password ${password}`, evidence: [], notes: [speed(begin, i + 1)] };
    } catch (e) {
      if (!(e instanceof GraphLockError) || e.code !== "DENIED") throw e;
    }
    report({ done: i + 1, total: PASSWORDS.length, unit: "passwords", text: password });
  }
  return nothing([], speed(begin, PASSWORDS.length));
};
function speed(begin: number, n: number) {
  const each = (performance.now() - begin) / n;
  const hours = (each * 1e6) / 3_600_000;
  return `${n} passwords, ${(each / 1000).toFixed(2)} seconds for each. At this speed a million passwords take about ${hours < 48 ? `${Math.round(hours)} hours` : `${Math.round(hours / 24)} days`}. An attacker with many graphics cards is much faster.`;
}

