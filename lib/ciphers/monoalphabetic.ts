import { ALPHABET, codeOf, keyLetters, mapLetters, preview, shuffled, uniqueLetters, upper } from "./shared";
import { CipherError, type Cipher, type CipherResult, type Keys } from "./types";

function substitute(text: string, alphabet: string, decrypt: boolean): CipherResult {
  const change = (c: string) =>
    decrypt ? ALPHABET[alphabet.indexOf(c)] : alphabet[codeOf(c)];
  const letters = [...upper(text)].filter((c) => /[A-Z]/.test(c));
  return {
    output: mapLetters(text, change),
    steps: [
      { title: "Substitution table", lines: [ALPHABET, alphabet] },
      { title: "Letter by letter", lines: preview(letters.map((c) => `${c} → ${change(c)}`)) },
    ],
    notes: [],
  };
}

function fullAlphabet(keys: Keys): string {
  const alphabet = upper(keys.alphabet ?? "").trim();
  if (!/^[A-Z]{26}$/.test(alphabet) || new Set(alphabet).size !== 26) {
    throw new CipherError("The cipher alphabet must contain all 26 letters, each exactly once.");
  }
  return alphabet;
}

export const keywordAlphabet = (keyword: string) => uniqueLetters(keyword + ALPHABET);

const WEAKNESS =
  "Each letter always becomes the same letter, so counting letters (frequency analysis) breaks it.";

export const monoalphabetic: Cipher = {
  id: "monoalphabetic",
  number: 3,
  name: "Monoalphabetic (no keyword)",
  summary: "Each letter is swapped for another, using a full 26-letter cipher alphabet as the key.",
  weakness: WEAKNESS,
  graphlock: "Not used on its own. Node K already covers it with a keyed table.",
  fields: [
    {
      id: "alphabet",
      label: "Cipher alphabet",
      kind: "text",
      help: "26 letters, each used once",
      generate: () => shuffled(ALPHABET).join(""),
    },
  ],
  sample: { text: "HELLO", keys: { alphabet: "QWERTYUIOPASDFGHJKLZXCVBNM" } },
  encrypt: (text, keys) => substitute(text, fullAlphabet(keys), false),
  decrypt: (text, keys) => substitute(text, fullAlphabet(keys), true),
};

const fromKeyword = (keys: Keys) => keywordAlphabet(keyLetters(keys, "keyword", "The keyword"));

export const monoalphabeticKeyword: Cipher = {
  id: "monoalphabetic-keyword",
  number: 4,
  name: "Monoalphabetic (keyword)",
  summary: "The keyword, without repeated letters, starts the cipher alphabet. The other letters follow.",
  weakness: WEAKNESS,
  graphlock: "Node K: a substitution table for all 256 byte values, shuffled by the key.",
  fields: [{ id: "keyword", label: "Keyword", kind: "text", help: "Letters A to Z" }],
  sample: { text: "HELLO", keys: { keyword: "SECURITY" } },
  encrypt: (text, keys) => substitute(text, fromKeyword(keys), false),
  decrypt: (text, keys) => substitute(text, fromKeyword(keys), true),
};
