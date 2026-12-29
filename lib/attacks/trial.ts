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
  /** The part of GraphLock that stops it. */
  part: string;
  why: string;
  use: readonly string[];
}

export const TRIALS: readonly Trial[] = [
  {
    attack: "byteShifts",
    title: "Try all shifts",
    like: "Broke Caesar",
    given: "The encrypted text",
    part: "Password path",
    why: "There is no single shift to find. The password chooses a path through six different steps in every round, and each byte gets its own shift inside one of them.",
    use: ["token"],
  },
  {
    attack: "byteFrequency",
    title: "Count the bytes",
    like: "Broke both Monoalphabetic ciphers",
    given: "The encrypted text",
    part: "Mixing",
    why: "The same letter gives a different byte at each place, because every byte is mixed with its neighbours and then combined with a keystream. The counts turn flat.",
    use: ["token"],
  },
  {
    attack: "byteKeyLength",
    title: "Look for a key length",
    like: "Broke Vigenere",
    given: "The encrypted text",
    part: "Keystream",
    why: "The last step uses a keystream as long as the message, so there is no short key that starts again after a few letters.",
    use: ["token"],
  },
  {
    attack: "linearSolve",
    title: "Known text and a linear solve",
    like: "Broke Hill",
    given: "The encrypted text and the first half of the message",
    part: "Four rounds",
    why: "Hill is inside GraphLock too, but between substitution tables, shifts and moves, four times over. One matrix can no longer describe the whole way.",
    use: ["token", "known"],
  },
  {
    attack: "reusedPassword",
    title: "Use one password three times",
    like: "Broke the reused Vernam key",
    given: "Three encrypted texts with one password, and the first words of a message",
    part: "Salt",
    why: "Every message gets 16 new random bytes, the salt. The same password then gives other keys and another path, so nothing cancels out.",
    use: ["token", "twin", "other", "word"],
  },
  {
    attack: "changedText",
    title: "Change one bit on the way",
    like: "None of the twelve notices this",
    given: "The encrypted text. The receiver then opens it with the right password",
    part: "Seal",
    why: "An HMAC seal covers the whole text. If one bit is different, the message is refused before anything is decrypted.",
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
