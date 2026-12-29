/** The attacks on GraphLock: what they correspond to, what they may see, and why they fail. */
import type { AttackName } from "./run";
import type { Loot } from "./types";

export interface Trial {
  attack: AttackName;
  title: string;
  /** The ciphers that fell to the same idea. */
  like: string;
  /** What the attacker gets besides the encrypted text. */
  given: string;
  why: string;
  use: readonly string[];
}

export const TRIALS: readonly Trial[] = [
  {
    attack: "byteShifts",
    title: "Try all shifts",
    like: "Broke Caesar",
    given: "The encrypted text",
    why: "No single shift is used. Every position gets its own.",
    use: ["token"],
  },
  {
    attack: "byteFrequency",
    title: "Count the bytes",
    like: "Broke both Monoalphabetic ciphers",
    given: "The encrypted text",
    why: "A keyed table, mixing, four rounds and a keystream flatten them.",
    use: ["token"],
  },
  {
    attack: "byteKeyLength",
    title: "Look for a key length",
    like: "Broke Vigenere",
    given: "The encrypted text",
    why: "There is no short key that repeats. The keystream is as long as the message.",
    use: ["token"],
  },
  {
    attack: "linearSolve",
    title: "Known text and a linear solve",
    like: "Broke Hill",
    given: "The encrypted text and the first half of the message",
    why: "The steps are not linear together. Keyed tables stand between the matrices.",
    use: ["token", "known"],
  },
  {
    attack: "reusedPassword",
    title: "Use one password three times",
    like: "Broke the reused Vernam key",
    given: "Three encrypted texts with one password, and the first words of a message",
    why: "A new salt for every message makes new keys.",
    use: ["token", "twin", "other", "word"],
  },
  {
    attack: "changedText",
    title: "Change one bit on the way",
    like: "None of the twelve notices this",
    given: "The encrypted text. The receiver then opens it with the right password",
    why: "The HMAC seal rejects it before anything is decrypted.",
    use: ["token", "password"],
  },
];

export const TRIAL_MESSAGE =
  "Our agent in the harbour says that the ship will stay for three more days. The captain is waiting for a letter from the north, and nobody on board knows what is inside the boxes. We should not wait any longer. Send two people with good papers, and let them ask for work. If they are still on the ship when it leaves, they must not write to us until they reach the next port.";
/** The other message that is sent with the same password. */
export const OTHER_MESSAGE = "Please burn the old papers tonight, lock the garden door, and take the first train in the morning.";
export const WEAK_PASSWORD = "karachi123";

export function trialLoot(trial: Trial, all: Loot): Loot {
  return Object.fromEntries(trial.use.map((k) => [k, all[k]]));
}
