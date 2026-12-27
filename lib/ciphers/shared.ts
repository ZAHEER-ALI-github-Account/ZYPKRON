import { CipherError, type Keys } from "./types";

export const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const mod = (value: number, m: number) => ((value % m) + m) % m;
export const upper = (text: string) => text.replace(/[a-z]/g, (c) => c.toUpperCase());
export const codeOf = (letter: string) => letter.charCodeAt(0) - 65;
export const letterOf = (code: number) => ALPHABET[mod(code, 26)];
export const chunk = <T>(items: ArrayLike<T>, size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    Array.from(items).slice(i * size, (i + 1) * size),
  );

/** Changes letters and leaves everything else in place. */
export const mapLetters = (text: string, change: (letter: string, index: number) => string) => {
  let index = 0;
  return upper(text).replace(/[A-Z]/g, (letter) => change(letter, index++));
};

export function lettersOnly(text: string): { letters: string; notes: string[] } {
  const all = upper(text);
  const letters = all.replace(/[^A-Z]/g, "");
  const removed = [...all].length - letters.length;
  return {
    letters,
    notes: removed
      ? [`${removed} unsupported character${removed > 1 ? "s were" : " was"} removed. This cipher works on A to Z only.`]
      : [],
  };
}

export function keyLetters(keys: Keys, id: string, label: string): string {
  const letters = upper(keys[id] ?? "").replace(/[^A-Z]/g, "");
  if (!letters) throw new CipherError(`${label} needs at least one letter from A to Z.`);
  return letters;
}

export function keyInteger(keys: Keys, id: string, label: string, min: number, max: number): number {
  const raw = (keys[id] ?? "").trim();
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || value < min || value > max) {
    throw new CipherError(`${label} must be a whole number from ${min} to ${max}.`);
  }
  return value;
}

/** Unbiased random integer from 0 to n-1. */
export function randomInt(n: number): number {
  const limit = Math.floor(2 ** 32 / n) * n;
  const box = new Uint32Array(1);
  do crypto.getRandomValues(box);
  while (box[0] >= limit);
  return box[0] % n;
}

export function shuffled<T>(items: Iterable<T>): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const uniqueLetters = (text: string) => [...new Set(text)].join("");

/** Keeps the step view short for long messages. */
export const preview = (lines: string[], limit = 12) =>
  lines.length > limit ? [...lines.slice(0, limit), `and ${lines.length - limit} more`] : lines;
