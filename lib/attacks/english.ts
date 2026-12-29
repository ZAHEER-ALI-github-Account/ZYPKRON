import { LETTER_SHARE, LEVEL, LOWEST, MISSING, QUADGRAMS } from "./english-data";

export { LETTER_SHARE };

const TABLE = new Float32Array(26 ** 4).fill(MISSING);
QUADGRAMS.forEach((group, level) => {
  for (let i = 0; i < group.length; i += 4) {
    let at = 0;
    for (let k = 0; k < 4; k++) at = at * 26 + group.charCodeAt(i + k) - 65;
    TABLE[at] = LOWEST + level * LEVEL;
  }
});

/** Letters as numbers from 0 to 25. Everything else is left out. */
export const codes = (text: string) =>
  Uint8Array.from([...text.toUpperCase()].filter((c) => c >= "A" && c <= "Z").map((c) => c.charCodeAt(0) - 65));

export const letters = (list: ArrayLike<number>) => Array.from(list, (c) => String.fromCharCode(65 + c)).join("");

/** How English a text looks: the sum of the logarithms of its four-letter groups. Higher is better. */
export function score(text: ArrayLike<number>, map?: ArrayLike<number>): number {
  if (text.length < 4) return MISSING;
  let sum = 0;
  let at = 0;
  for (let i = 0; i < text.length; i++) {
    at = (at % 17576) * 26 + (map ? map[text[i]] : text[i]);
    if (i >= 3) sum += TABLE[at];
  }
  return sum;
}

/** The same for one group of four, on average. English texts reach about -4.4, and random letters about -7. */
export const fluency = (text: ArrayLike<number>) => score(text) / Math.max(1, text.length - 3);

/** Below this, an attack must say that its own answer does not look like English. */
export const ENGLISH = -5.4;

export function countLetters(text: ArrayLike<number>) {
  const counts = new Array<number>(26).fill(0);
  for (let i = 0; i < text.length; i++) counts[text[i]]++;
  return counts;
}

/** The chance that two signs picked from the text are the same. */
export function coincidence(counts: number[]) {
  const n = counts.reduce((a, b) => a + b, 0);
  return n < 2 ? 0 : counts.reduce((sum, c) => sum + c * (c - 1), 0) / (n * (n - 1));
}

/** A small random generator with a fixed start, so the same ciphertext always gives the same run. */
export function generator(seed = 0x2f6e2b1) {
  let s = seed;
  return (n: number) => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
}
