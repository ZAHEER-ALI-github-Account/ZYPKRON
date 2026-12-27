import { railOrder } from "@/lib/graphlock/nodes";
import { keyInteger, lettersOnly } from "./shared";
import type { Cipher, Keys, Step } from "./types";

const VIEW = 40;

function fence(letters: string, rails: number): Step {
  const shown = letters.slice(0, VIEW);
  const rows = Array.from({ length: rails }, () => Array.from(shown, () => "."));
  const cycle = 2 * rails - 2;
  [...shown].forEach((c, i) => {
    const m = i % cycle;
    rows[Math.min(m, cycle - m)][i] = c;
  });
  return {
    title: letters.length > VIEW ? `Zigzag (first ${VIEW} letters)` : "Zigzag",
    lines: rows.map((r) => r.join("")),
  };
}

const railsOf = (keys: Keys) => keyInteger(keys, "rails", "Rails", 2, 10);

export const railFence: Cipher = {
  id: "rail-fence",
  number: 11,
  name: "Rail Fence",
  summary: "The message is written in a zigzag over several rails and read rail by rail.",
  weakness: "Letters never change, only their positions, and there are very few rail counts to try.",
  graphlock: "Node R: zigzag reordering of bytes on 2 to 7 rails.",
  fields: [{ id: "rails", label: "Rails", kind: "number", help: "2 to 10", min: 2, max: 10 }],
  sample: { text: "WEAREDISCOVEREDFLEEATONCE", keys: { rails: "3" } },
  encrypt(text, keys) {
    const rails = railsOf(keys);
    const { letters, notes } = lettersOnly(text);
    const output = railOrder(letters.length, rails).map((i) => letters[i]).join("");
    return { output, steps: [fence(letters, rails), { title: "Read rail by rail", lines: [output] }], notes };
  },
  decrypt(text, keys) {
    const rails = railsOf(keys);
    const { letters, notes } = lettersOnly(text);
    const out: string[] = [];
    railOrder(letters.length, rails).forEach((to, i) => (out[to] = letters[i]));
    const output = out.join("");
    return { output, steps: [fence(output, rails), { title: "Read along the zigzag", lines: [output] }], notes };
  },
};
