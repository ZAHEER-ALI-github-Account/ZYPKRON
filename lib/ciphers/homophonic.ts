import { utf8 } from "@/lib/graphlock/bytes";
import { keyedShuffle } from "@/lib/graphlock/prf";
import { ALPHABET, chunk, codeOf, lettersOnly, preview, randomInt } from "./shared";
import { CipherError, type Cipher, type Keys } from "./types";

/** How many of the 100 codes each letter gets, A to Z, by English letter frequency. */
const SHARE = [8, 2, 3, 4, 12, 2, 2, 6, 6, 1, 1, 4, 2, 6, 7, 2, 1, 6, 6, 9, 3, 1, 2, 1, 2, 1];

/** codes[letter] is the list of two-digit codes for that letter. */
export function codeTable(keys: Keys): string[][] {
  const phrase = (keys.phrase ?? "").normalize("NFKC");
  if (!phrase.trim()) throw new CipherError("Enter a key phrase.");
  const codes = keyedShuffle(utf8(phrase), "homophonic", 100).map((n) => String(n).padStart(2, "0"));
  let at = 0;
  return SHARE.map((count) => codes.slice(at, (at += count)).sort());
}

const tableStep = (table: string[][]) => ({
  title: "Code table",
  lines: table.map((codes, i) => `${ALPHABET[i]}: ${codes.join(" ")}`),
});

export const homophonic: Cipher = {
  id: "homophonic",
  number: 5,
  name: "Homophonic",
  summary: "Common letters own several number codes, and one is picked at random each time.",
  weakness: "It hides single letter counts, but pairs of letters and long texts still give it away.",
  graphlock: "The idea that one message can give many outputs. GraphLock does it with a random salt.",
  fields: [{ id: "phrase", label: "Key phrase", kind: "text", help: "Shuffles the 100 codes" }],
  sample: { text: "MEET ME HERE", keys: { phrase: "copper lantern" } },
  encrypt(text, keys) {
    const table = codeTable(keys);
    const { letters, notes } = lettersOnly(text);
    const out = [...letters].map((c) => {
      const codes = table[codeOf(c)];
      return codes[randomInt(codes.length)];
    });
    return {
      output: out.join(" "),
      steps: [
        tableStep(table),
        { title: "Random picks", lines: preview(out.map((code, i) => `${letters[i]} → ${code}`)) },
      ],
      notes,
    };
  },
  decrypt(text, keys) {
    const table = codeTable(keys);
    const digits = text.replace(/\s+/g, "");
    if (!/^(\d\d)*$/.test(digits)) {
      throw new CipherError("Enter two-digit codes from 00 to 99, such as 07 42 91.");
    }
    const codes = chunk(digits, 2).map((d) => d.join(""));
    const letters = codes.map((code) => ALPHABET[table.findIndex((list) => list.includes(code))]);
    return {
      output: letters.join(""),
      steps: [
        tableStep(table),
        { title: "Look up each code", lines: preview(codes.map((c, i) => `${c} → ${letters[i]}`)) },
      ],
      notes: [],
    };
  },
};
