import { spiralOrder } from "@/lib/graphlock/nodes";
import { chunk, keyInteger, lettersOnly, mod, preview } from "./shared";
import { CipherError, type Cipher, type Keys, type Step } from "./types";

const widthOf = (keys: Keys) => keyInteger(keys, "width", "Width", 2, 12);

const grid = (letters: string, width: number): Step => ({
  title: "Grid, filled row by row",
  lines: preview(chunk(letters, width).map((row) => row.join(" "))),
});

export const route: Cipher = {
  id: "route",
  number: 12,
  name: "Route",
  summary: "The message fills a grid and is read along a clockwise spiral from the top-left corner.",
  weakness: "Letters never change, so letter counts stay normal, and there are few grid shapes to try.",
  graphlock: "Node O: clockwise spiral reordering of bytes on a grid 3 to 8 wide.",
  fields: [{ id: "width", label: "Width", kind: "number", help: "2 to 12 columns", min: 2, max: 12 }],
  sample: { text: "HELLOWORLD", keys: { width: "4" } },
  encrypt(text, keys) {
    const width = widthOf(keys);
    const { letters, notes } = lettersOnly(text);
    const missing = mod(-letters.length, width);
    if (missing) notes.push(`${missing} X ${missing > 1 ? "letters were" : "was"} added to fill the grid.`);
    const full = letters + "X".repeat(missing);
    const output = spiralOrder(full.length, width).map((i) => full[i]).join("");
    return { output, steps: [grid(full, width), { title: "Read the spiral", lines: [output] }], notes };
  },
  decrypt(text, keys) {
    const width = widthOf(keys);
    const { letters, notes } = lettersOnly(text);
    if (letters.length % width) {
      throw new CipherError(`The number of letters must be a multiple of the width (${width}).`);
    }
    const out: string[] = [];
    spiralOrder(letters.length, width).forEach((to, i) => (out[to] = letters[i]));
    const output = out.join("");
    notes.push("X letters at the end may be padding. The cipher cannot tell, so they are left in.");
    return { output, steps: [grid(output, width), { title: "Read row by row", lines: [output] }], notes };
  },
};
