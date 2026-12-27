import { chunk, codeOf, letterOf, lettersOnly, mod, preview, upper } from "./shared";
import { CipherError, type Cipher, type CipherResult, type Keys } from "./types";

type Matrix = number[][];

const minor = (m: Matrix, row: number, col: number): Matrix =>
  m.filter((_, r) => r !== row).map((line) => line.filter((_, c) => c !== col));

const determinant = (m: Matrix): number =>
  m.length === 1
    ? m[0][0]
    : m[0].reduce((sum, v, c) => sum + (c % 2 ? -1 : 1) * v * determinant(minor(m, 0, c)), 0);

const inverseOf = (n: number) =>
  Array.from({ length: 26 }, (_, i) => i).find((i) => mod(n * i, 26) === 1);

function readKey(keys: Keys): { matrix: Matrix; inverse: Matrix } {
  const letters = upper(keys.key ?? "").replace(/\s+/g, "");
  if (!/^([A-Z]{4}|[A-Z]{9})$/.test(letters)) {
    throw new CipherError("The key must be 4 letters (2x2) or 9 letters (3x3), A to Z only.");
  }
  const size = Math.sqrt(letters.length);
  const matrix = chunk([...letters].map(codeOf), size);
  const scale = inverseOf(determinant(matrix));
  if (scale === undefined) {
    throw new CipherError("This key matrix has no inverse mod 26, so it could never be decrypted. Try another key.");
  }
  const inverse = matrix.map((line, r) =>
    line.map((_, c) => mod(((r + c) % 2 ? -1 : 1) * determinant(minor(matrix, c, r)) * scale, 26)),
  );
  return { matrix, inverse };
}

function multiply(matrix: Matrix, letters: string, title: string, notes: string[]): CipherResult {
  const blocks = chunk(letters, matrix.length).map((b) => b.join(""));
  const out = blocks.map((block) =>
    matrix
      .map((line) => letterOf(line.reduce((sum, v, i) => sum + v * codeOf(block[i]), 0)))
      .join(""),
  );
  return {
    output: out.join(""),
    steps: [
      { title, lines: matrix.map((line) => line.map((v) => String(v).padStart(2)).join("  ")) },
      { title: "Block by block", lines: preview(out.map((o, i) => `${blocks[i]} → ${o}`)) },
    ],
    notes,
  };
}

export const hill: Cipher = {
  id: "hill",
  number: 7,
  name: "Hill",
  summary: "Blocks of letters become numbers and are multiplied by a key matrix mod 26.",
  weakness: "It is fully linear. A few known letter blocks are enough to solve for the key.",
  graphlock: "Node H: a 2x2 matrix mod 256 that mixes neighbouring bytes.",
  fields: [{ id: "key", label: "Key matrix", kind: "text", help: "4 letters (2x2) or 9 letters (3x3), row by row" }],
  sample: { text: "ACT", keys: { key: "GYBNQKURP" } },
  encrypt(text, keys) {
    const { matrix } = readKey(keys);
    const { letters, notes } = lettersOnly(text);
    const missing = mod(-letters.length, matrix.length);
    if (missing) notes.push(`${missing} X ${missing > 1 ? "letters were" : "was"} added to fill the last block.`);
    return multiply(matrix, letters + "X".repeat(missing), "Key matrix", notes);
  },
  decrypt(text, keys) {
    const { matrix, inverse } = readKey(keys);
    const { letters, notes } = lettersOnly(text);
    if (letters.length % matrix.length) {
      throw new CipherError(`The number of letters must be a multiple of ${matrix.length} for this key.`);
    }
    notes.push("X letters at the end may be padding. The cipher cannot tell, so they are left in.");
    return multiply(inverse, letters, "Inverse matrix mod 26", notes);
  },
};
