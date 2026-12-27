import { shiftText } from "./caesar";
import type { Cipher } from "./types";

export const rot13: Cipher = {
  id: "rot13",
  number: 2,
  name: "ROT-13",
  summary: "A Caesar shift of 13. Doing it twice brings the message back.",
  weakness: "It has no key, so it hides nothing from anyone who knows the name.",
  graphlock: "Not used. A step without a key adds no secrecy.",
  fields: [],
  sample: { text: "HELLO", keys: {} },
  encrypt: (text) => shiftText(text, 13),
  decrypt: (text) => shiftText(text, 13),
};
