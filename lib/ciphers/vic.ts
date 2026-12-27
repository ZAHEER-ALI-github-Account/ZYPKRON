import { mod, preview, upper } from "./shared";
import { CipherError, type Cipher, type Keys } from "./types";

const TOP = "ET AON RIS";
const ROWS: Record<string, string> = { 2: "BCDFGHJKLM", 6: "PQ/UVWXYZ." };

const CODES = new Map<string, string>([
  ...[...TOP].flatMap((c, i): [string, string][] => (c === " " ? [] : [[c, String(i)]])),
  ...Object.entries(ROWS).flatMap(([row, chars]) =>
    [...chars].map((c, i): [string, string] => [c, `${row}${i}`]),
  ),
]);

function addKey(digits: string, keys: Keys, sign: 1 | -1): string {
  const key = (keys.digits ?? "").trim();
  if (!/^\d+$/.test(key)) throw new CipherError("The key must contain digits only, such as 0452.");
  return Array.from(digits, (d, i) => mod(+d + sign * +key[i % key.length], 10)).join("");
}

const BOARD = {
  title: "Straddling checkerboard",
  lines: ["    0 1 2 3 4 5 6 7 8 9", `    ${[...TOP].join(" ")}`, ...Object.entries(ROWS).map(([r, c]) => `${r}   ${[...c].join(" ")}`)],
};
const TEACHING =
  "Simplified teaching version. The full spy cipher also has complex key generation and two transpositions.";

export const vic: Cipher = {
  id: "vic",
  number: 10,
  name: "VIC (simplified teaching version)",
  summary: "A checkerboard turns letters into one or two digits. Then key digits are added without carrying.",
  weakness: "This short version repeats its key digits, so patterns survive. The full version is much harder.",
  graphlock: "Chain addition: at the start of every round, each byte is added to the one before it.",
  fields: [{ id: "digits", label: "Key digits", kind: "text", help: "Digits 0 to 9" }],
  sample: { text: "ATTACKATDAWN", keys: { digits: "0452" } },
  encrypt(text, keys) {
    const all = [...upper(text)];
    const kept = all.filter((c) => CODES.has(c));
    const removed = all.length - kept.length;
    const plain = kept.map((c) => CODES.get(c)).join("");
    const output = addKey(plain, keys, 1);
    return {
      output,
      steps: [
        BOARD,
        { title: "Letters to digits", lines: preview(kept.map((c) => `${c} → ${CODES.get(c)}`)) },
        { title: "Add the key, no carrying", lines: [plain, output] },
      ],
      notes: removed
        ? [TEACHING, `${removed} unsupported character${removed > 1 ? "s were" : " was"} removed. The board holds A to Z, "." and "/".`]
        : [TEACHING],
    };
  },
  decrypt(text, keys) {
    const digits = text.replace(/\s+/g, "");
    if (!/^\d*$/.test(digits)) throw new CipherError("Enter digits only.");
    const plain = addKey(digits, keys, -1);
    let output = "";
    for (let i = 0; i < plain.length; i++) {
      const row = ROWS[plain[i]];
      if (row && i + 1 === plain.length) {
        throw new CipherError("The digits end in the middle of a letter. The text or key is wrong.");
      }
      output += row ? row[+plain[++i]] : TOP[+plain[i]];
    }
    return {
      output,
      steps: [
        { title: "Subtract the key, no borrowing", lines: [digits, plain] },
        BOARD,
        { title: "Digits to letters", lines: [output] },
      ],
      notes: [TEACHING],
    };
  },
};
