import { ALPHABET, codeOf, keyInteger, letterOf, mapLetters, preview, upper } from "./shared";
import type { Cipher, CipherResult } from "./types";

export function shiftText(text: string, shift: number): CipherResult {
  const row = [...ALPHABET].map((c) => letterOf(codeOf(c) + shift)).join("");
  const letters = [...upper(text)].filter((c) => /[A-Z]/.test(c));
  return {
    output: mapLetters(text, (c) => letterOf(codeOf(c) + shift)),
    steps: [
      { title: "Shifted alphabet", lines: [ALPHABET, row] },
      {
        title: "Letter by letter",
        lines: preview(letters.map((c) => `${c} → ${letterOf(codeOf(c) + shift)}`)),
      },
    ],
    notes: [],
  };
}

const shiftOf = (keys: Record<string, string>) => keyInteger(keys, "shift", "Shift", 0, 25);

export const caesar: Cipher = {
  id: "caesar",
  number: 1,
  name: "Caesar",
  summary: "Every letter moves the same number of places along the alphabet.",
  weakness: "Only 25 useful shifts exist, so anyone can try them all in seconds.",
  graphlock: "The basic shift lives inside node V, where every position gets a different shift.",
  fields: [{ id: "shift", label: "Shift", kind: "number", help: "0 to 25", min: 0, max: 25 }],
  sample: { text: "HELLO", keys: { shift: "3" } },
  encrypt: (text, keys) => shiftText(text, shiftOf(keys)),
  decrypt: (text, keys) => shiftText(text, -shiftOf(keys)),
};
