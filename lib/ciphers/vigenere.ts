import { codeOf, keyLetters, letterOf, mapLetters, preview } from "./shared";
import type { Cipher, CipherResult, Keys } from "./types";

function shiftByKey(text: string, keys: Keys, sign: 1 | -1): CipherResult {
  const keyword = keyLetters(keys, "keyword", "The keyword");
  const lines: string[] = [];
  const output = mapLetters(text, (c, i) => {
    const k = keyword[i % keyword.length];
    const result = letterOf(codeOf(c) + sign * codeOf(k));
    lines.push(`${c} ${sign > 0 ? "+" : "-"} ${k} (${codeOf(k)}) → ${result}`);
    return result;
  });
  return {
    output,
    steps: [
      { title: "Repeating key", lines: [keyword] },
      { title: "Letter by letter", lines: preview(lines) },
    ],
    notes: [],
  };
}

export const vigenere: Cipher = {
  id: "vigenere",
  number: 8,
  name: "Vigenere",
  summary: "A keyword gives each position its own Caesar shift, and the keyword repeats.",
  weakness: "The repeating key leaves repeating patterns that reveal its length (Kasiski examination).",
  graphlock: "Node V: a different shift for each position, made from the key.",
  fields: [{ id: "keyword", label: "Keyword", kind: "text", help: "Letters A to Z" }],
  sample: { text: "ATTACKATDAWN", keys: { keyword: "LEMON" } },
  encrypt: (text, keys) => shiftByKey(text, keys, 1),
  decrypt: (text, keys) => shiftByKey(text, keys, -1),
};
