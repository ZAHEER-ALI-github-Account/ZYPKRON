import { ALPHABET, chunk, keyLetters, lettersOnly, mod, preview, uniqueLetters } from "./shared";
import { CipherError, type Cipher, type CipherResult, type Keys } from "./types";

const squareFor = (keys: Keys) =>
  uniqueLetters((keyLetters(keys, "keyword", "The keyword") + ALPHABET).replaceAll("J", "I"));

const filler = (letter: string) => (letter === "X" ? "Q" : "X");

export function splitPairs(letters: string): string[] {
  const pairs: string[] = [];
  for (let i = 0; i < letters.length; ) {
    const a = letters[i];
    const b = letters[i + 1];
    if (b === undefined || a === b) {
      pairs.push(a + filler(a));
      i += 1;
    } else {
      pairs.push(a + b);
      i += 2;
    }
  }
  return pairs;
}

function movePair(square: string, pair: string, step: number): string {
  const [a, b] = [...pair].map((c) => square.indexOf(c));
  const [r1, c1, r2, c2] = [Math.floor(a / 5), a % 5, Math.floor(b / 5), b % 5];
  const at = (r: number, c: number) => square[mod(r, 5) * 5 + mod(c, 5)];
  if (r1 === r2) return at(r1, c1 + step) + at(r2, c2 + step);
  if (c1 === c2) return at(r1 + step, c1) + at(r2 + step, c2);
  return at(r1, c2) + at(r2, c1);
}

function process(square: string, pairs: string[], step: number, notes: string[]): CipherResult {
  const out = pairs.map((pair) => movePair(square, pair, step));
  return {
    output: out.join(""),
    steps: [
      { title: "5x5 key square", lines: chunk(square, 5).map((row) => row.join(" ")) },
      { title: "Pair by pair", lines: preview(out.map((o, i) => `${pairs[i]} → ${o}`)) },
    ],
    notes,
  };
}

export const playfair: Cipher = {
  id: "playfair",
  number: 6,
  name: "Playfair",
  summary: "Letters are encrypted in pairs, using rows, columns and rectangles in a 5x5 square.",
  weakness: "Pairs keep their own pattern, so counting letter pairs breaks it with enough text.",
  graphlock: "Node P: the same pair and rectangle rule on a 16x16 grid of all byte values.",
  fields: [{ id: "keyword", label: "Keyword", kind: "text", help: "Letters A to Z. I and J share a cell" }],
  sample: { text: "HIDETHEGOLDINTHETREESTUMP", keys: { keyword: "PLAYFAIREXAMPLE" } },
  encrypt(text, keys) {
    const { letters, notes } = lettersOnly(text);
    const pairs = splitPairs(letters.replaceAll("J", "I"));
    if (letters.includes("J")) notes.push("J was changed to I, because they share one cell.");
    if (pairs.join("").length > letters.length) {
      notes.push("Extra X or Q letters were added to split double letters or complete the last pair.");
    }
    return process(squareFor(keys), pairs, 1, notes);
  },
  decrypt(text, keys) {
    const { letters, notes } = lettersOnly(text);
    const pairs = chunk(letters.replaceAll("J", "I"), 2).map((p) => p.join(""));
    if (pairs.some((p) => p.length < 2 || p[0] === p[1])) {
      throw new CipherError(
        "This is not Playfair text. It needs an even number of letters and no pair with two equal letters.",
      );
    }
    notes.push(
      "Some X or Q letters may have been added during encryption. Playfair cannot tell them from real ones, so they are left in. J appears as I.",
    );
    return process(squareFor(keys), pairs, -1, notes);
  },
};
