/**
 * Prepares the attacks. This part runs on the page and knows the message and the key. It hands only the `loot` to the attack,
 * and compares the answer with the real message afterwards.
 */
import { CIPHERS, CipherError, type Cipher, type Keys } from "@/lib/ciphers";
import { splitPairs } from "@/lib/ciphers/playfair";
import { ALPHABET, letterOf, randomInt, shuffled, upper } from "@/lib/ciphers/shared";
import type { AttackName } from "./run";
import { UNKNOWN, type Loot } from "./types";

export type Values = Record<string, string>;
export interface Field {
  id: string;
  label: string;
  hint?: string;
  long?: boolean;
}
export interface Prepared {
  attack: AttackName;
  loot: Loot;
  /** The real key, shown only after the attack has finished. */
  key: string;
  /** What the attack should find, in the form in which it writes its answer. */
  truth: string;
  /** What the attacker can see, for the page. */
  sees: [label: string, text: string][];
}
export interface Case {
  cipher: Cipher;
  /** Short name of the attack, for the table. */
  attack: string;
  /** The weakness in a few words, for the table. */
  flaw: string;
  improved: string;
  works: string;
  weakness: string;
  /** What the attack really does, in order. */
  steps: string[];
  next: string;
  fields: Field[];
  sample: Values;
  /** Too little text for this attack. */
  short: Values;
  prepare: (values: Values, key?: Keys) => Prepared;
}

const pick = <T>(list: readonly T[]) => list[randomInt(list.length)];
const between = (a: number, b: number) => a + randomInt(b - a + 1);
const randomWord = (size: number) => Array.from({ length: size }, () => letterOf(randomInt(26))).join("");
const onlyLetters = (text: string) => upper(text).replace(/[^A-Z]/g, "");

function need(text: string, count: number, what = "The message") {
  if (onlyLetters(text).length < count) throw new CipherError(`${what} needs at least ${count} letters from A to Z.`);
}

const MESSAGE: Field = { id: "text", label: "Your message", long: true };

const LIBRARY =
  "The night train leaves the old station at ten minutes past eleven. Take the last carriage and sit on the left side, where the window does not close. A woman with a grey coat will ask you for the time. Tell her that your watch has stopped, and she will give you the small brown envelope. Do not open it before the border. When the train slows down near the river, leave the envelope under the seat and walk to the front without looking back.";
const HARBOUR =
  "Our agent in the harbour says that the ship will stay for three more days. The captain is waiting for a letter from the north, and nobody on board knows what is inside the boxes. We should not wait any longer. Send two people with good papers, and let them ask for work. If they are still on the ship when it leaves, they must not write to us until they reach the next port.";
const MARKET =
  "Meet the teacher at the market in the morning. She will be near the stand with the green apples, and she will carry a basket and a newspaper. Say nothing about the letters. If there is a red flag at the gate, the meeting is over and everybody goes home. The next meeting will then be on Thursday at the same place and at the same time.";

/** For the ciphers where text and one key are enough. */
function simple(id: string, attack: AttackName, fresh: () => Keys, tell: (k: Keys) => string, truth: (text: string) => string, least = 1) {
  const cipher = CIPHERS.find((c) => c.id === id)!;
  return {
    cipher,
    prepare: ({ text }: Values, key: Keys = fresh()): Prepared => {
      need(text, least);
      const secret = cipher.encrypt(text, key).output;
      return { attack, loot: { cipher: secret }, key: tell(key), truth: truth(text), sees: [["Ciphertext", secret]] };
    },
  };
}

/** The first letters of a message, cut where they end in the text itself. */
function opening(text: string, count: number) {
  let seen = 0;
  for (let i = 0; i < text.length; i++) if (/[a-z]/i.test(text[i]) && ++seen === count) return text.slice(0, i + 1);
  return text;
}

const byId = (id: string) => CIPHERS.find((c) => c.id === id)!;

function hillKey(): Keys {
  const size = pick([4, 9]);
  for (;;) {
    const key = randomWord(size);
    try {
      byId("hill").encrypt("A", { key });
      return { key };
    } catch {
      // About three of four random matrices have no inverse, so they cannot be keys.
    }
  }
}

export const CASES: readonly Case[] = [
  {
    ...simple("caesar", "shifts", () => ({ shift: String(between(1, 25)) }), (k) => `Shift ${k.shift}`, upper),
    attack: "Try all 25 shifts",
    flaw: "Only 25 keys",
    improved: "A message was no longer readable at a glance. Sender and receiver only had to agree on one number.",
    works: "Every letter moves by the same number.",
    weakness: "There are only 25 useful keys.",
    steps: ["Try every shift.", "Score each result against English.", "Keep the best one."],
    next: "Far more keys.",
    fields: [MESSAGE],
    sample: { text: "The library closes at nine. Meet me at the east gate." },
    short: { text: "Hi" },
  },
  {
    ...simple("rot13", "again", () => ({}), () => "There is no key", upper),
    attack: "Apply it again",
    flaw: "No key at all",
    improved: "Nothing for secrecy. It is handy for hiding the end of a joke, because the same step writes and reads it.",
    works: "It is Caesar with the shift fixed at 13.",
    weakness: "It has no key at all.",
    steps: ["Apply ROT-13 again.", "The message returns."],
    next: "A real secret key.",
    fields: [MESSAGE],
    sample: { text: "The butler did it, with the candlestick, in the library." },
    short: { text: "Hi" },
  },
  {
    ...simple("monoalphabetic", "table", () => ({ alphabet: shuffled(ALPHABET).join("") }), (k) => k.alphabet, upper, 4),
    attack: "Letter counts and climbing",
    flaw: "Letter counts stay visible",
    improved: "The key is a whole mixed alphabet. There are about 4 x 10^26 of them, so trying them all is out of reach.",
    works: "Each letter gets its own replacement.",
    weakness: "The same letter always gets the same replacement, so the letter counts survive.",
    steps: ["Count the letters.", "Match them with English.", "Swap letters until the text reads well."],
    next: "A key that people can remember.",
    fields: [MESSAGE],
    sample: { text: LIBRARY },
    short: { text: "Meet me at the gate tonight." },
  },
  {
    ...simple("monoalphabetic-keyword", "keywordTable", () => ({ keyword: pick(["LANTERN", "COPPER", "MONSOON", "VELVET", "HARBOUR", "JASMINE", "QUARTZ"]) }), (k) => `Keyword ${[...new Set(k.keyword)].join("")}`, upper, 4),
    attack: "Letter counts, then read the keyword",
    flaw: "Letter counts, and an ordered alphabet",
    improved: "One word is enough to rebuild the whole alphabet, so nothing has to be written down.",
    works: "The replacement alphabet comes from a word.",
    weakness: "It is easier to remember, but the letter counts still survive.",
    steps: ["Count the letters.", "Match them with English.", "Swap letters until the text reads well.", "Look for the keyword at the start of the found alphabet."],
    next: "A way to hide the letter counts.",
    fields: [MESSAGE],
    sample: { text: HARBOUR },
    short: { text: "The ship leaves at dawn." },
  },
  {
    cipher: byId("homophonic"),
    attack: "Known text fills the code table",
    flaw: "A code always means one letter",
    improved: "E has twelve codes and T has nine, so counting single codes shows almost nothing.",
    works: "Common letters get several codes.",
    weakness: "Each code always means the same letter.",
    steps: ["Take a message we know.", "Match each code to its letter.", "Read a second message with the same table."],
    next: "Work on pairs, not on single letters.",
    fields: [{ ...MESSAGE, id: "known", label: "Message that became known" }, { ...MESSAGE, id: "text", label: "Second, secret message" }],
    sample: { known: LIBRARY, text: MARKET.slice(0, 145) },
    short: { known: "Good morning.", text: "Meet the teacher at the market in the morning." },
    prepare({ known, text }, key = { phrase: randomWord(12) }) {
      need(known, 1, "The known message");
      need(text, 1, "The second message");
      const [knownCipher, cipher] = [known, text].map((m) => this.cipher.encrypt(m, key).output);
      return {
        attack: "codeBook",
        loot: { knownCipher, known, cipher },
        key: `Key phrase ${key.phrase}, 100 codes`,
        truth: onlyLetters(text),
        sees: [["Known message", known], ["Its ciphertext", knownCipher], ["Second ciphertext", cipher]],
      };
    },
  },
  {
    cipher: byId("playfair"),
    attack: "Repeated and reversed pairs, known text",
    flaw: "Same pair, same result",
    improved: "Pairs are encrypted together. There are 600 possible pairs instead of 26 letters, so counting needs far more text.",
    works: "It replaces letters in pairs with a 5x5 square.",
    weakness: "The same pair always gives the same result, and a reversed pair gives a reversed result.",
    steps: ["Match pairs from the known first half.", "Reverse them, which gives more pairs for free.", "Fill them in the rest of the message. This is a partial break."],
    next: "Mix whole groups of letters.",
    fields: [MESSAGE],
    sample: { text: MARKET },
    short: { text: "Wait for the signal." },
    prepare({ text }, key = { keyword: randomWord(9) }) {
      need(text, 4);
      const cipher = this.cipher.encrypt(text, key).output;
      const known = opening(text, Math.floor(onlyLetters(text).length / 2));
      return {
        attack: "pairs",
        loot: { cipher, known },
        key: `Keyword ${[...new Set(key.keyword)].join("")}`,
        truth: splitPairs(onlyLetters(text).replaceAll("J", "I")).join(""),
        sees: [["Ciphertext", cipher], ["Known first half", known]],
      };
    },
  },
  {
    cipher: byId("hill"),
    attack: "Known text and a linear solve",
    flaw: "Only linear equations",
    improved: "Two or three letters are mixed together. If one of them changes, the whole block changes.",
    works: "It multiplies groups of letters by a matrix.",
    weakness: "It is only linear algebra.",
    steps: ["Take known text and its ciphertext.", "Write them as matrices.", "Invert, and solve for the key."],
    next: "A different change at every position.",
    fields: [MESSAGE],
    sample: { text: "Bring the documents to the north tower before midnight and burn the map." },
    short: { text: "No no no no no no no no no no no no." },
    prepare({ text }, key = hillKey()) {
      need(text, 6);
      const cipher = this.cipher.encrypt(text, key).output;
      const known = opening(text, 24);
      const fill = (key.key.length === 9 ? 3 : 2);
      const plain = onlyLetters(text);
      return {
        attack: "matrix",
        loot: { cipher, known },
        key: `Matrix ${key.key}`,
        truth: plain + "X".repeat((fill - (plain.length % fill)) % fill),
        sees: [["Ciphertext", cipher], [`Known first ${Math.min(24, plain.length)} letters`, known]],
      };
    },
  },
  {
    ...simple("vigenere", "keyLength", () => ({ keyword: randomWord(between(5, 9)) }), (k) => `Keyword ${k.keyword}`, upper, 4),
    attack: "Key length, then column by column",
    flaw: "The keyword repeats",
    improved: "The shift depends on the position. The same E becomes a different letter at the next place, and the counts turn flat.",
    works: "A keyword gives each position its own shift.",
    weakness: "The keyword repeats.",
    steps: ["Find the likely keyword lengths.", "Split the text into columns.", "Solve every column like Caesar, and keep the best length."],
    next: "A key that never repeats.",
    fields: [MESSAGE],
    sample: { text: HARBOUR },
    short: { text: "Attack at dawn." },
  },
  {
    cipher: byId("vernam"),
    attack: "Two messages with one key",
    flaw: "Useless if the key is used twice",
    improved: "The key is random, as long as the message, and used once. Then every possible message fits the ciphertext, and there is nothing to find.",
    works: "It combines the message with a random key of the same length, using XOR.",
    weakness: "It is safe only if the key is random and used once.",
    steps: ["Take two messages with the same key.", "XOR them. The key cancels out.", "Try known words in every place to reveal text."],
    next: "Strong keys, made fresh for every message.",
    fields: [
      { ...MESSAGE, id: "first", label: "First message" },
      { ...MESSAGE, id: "text", label: "Second message, same key" },
      { id: "word", label: "Words the attacker expects in the first message" },
    ],
    sample: {
      first: "Good evening. The meeting is moved to Friday at noon.",
      text: "Please burn the old papers and lock the garden door.",
      word: "The meeting is moved to",
    },
    short: { first: "Good evening.", text: "Lock the door.", word: "tea" },
    prepare({ first, text, word }, key) {
      need(first, 1, "The first message");
      need(text, 1, "The second message");
      const [a, b] = [first, text].map((m) => m.replace(/[^\x20-\x7e]/g, ""));
      // One random 7-bit sign for each sign of the message.
      const pad = key ?? { key: Array.from({ length: Math.max(a.length, b.length) }, () => String.fromCharCode(randomInt(128))).join("") };
      const [one, two] = [a, b].map((m) => this.cipher.encrypt(m, pad).output);
      const hex = [...pad.key].map((c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
      return {
        attack: "reusedKey",
        loot: { first: one, second: two, word },
        key: hex,
        truth: b,
        sees: [["First ciphertext", one], ["Second ciphertext", two], ["Expected words", word]],
      };
    },
  },
  {
    cipher: byId("vic"),
    attack: "Subtract the known text",
    flaw: "Key digits repeat",
    improved: "It works with pencil, paper and a few digits that a spy can remember. Letters turn into one or two digits, so even their length is hidden.",
    works: "Letters become digits, and then key digits are added.",
    weakness: "In this simplified version the short key repeats.",
    steps: ["Turn the known text into digits.", "Subtract them from the ciphertext.", "Look for the digits that repeat. They are the key."],
    next: "Longer keys.",
    fields: [MESSAGE],
    sample: { text: "The contact waits at the harbour. Bring the second key and leave before sunrise." },
    short: { text: "Now." },
    prepare({ text }, key = { digits: Array.from({ length: between(4, 8) }, () => randomInt(10)).join("") }) {
      need(text, 1);
      const cipher = this.cipher.encrypt(text, key).output;
      const known = opening(text, Math.min(16, Math.ceil(onlyLetters(text).length / 2)));
      return {
        attack: "repeatingDigits",
        loot: { cipher, known },
        key: `Digits ${key.digits}`,
        truth: this.cipher.decrypt(cipher, key).output,
        sees: [["Ciphertext", cipher], ["Known start", known]],
      };
    },
  },
  {
    ...simple("rail-fence", "rails", () => ({ rails: String(between(2, 10)) }), (k) => `Rail count ${k.rails}`, onlyLetters, 2),
    attack: "Try every rail count",
    flaw: "Only 9 keys",
    improved: "The letters stay the same but move. Words fall apart, and pairs of letters are torn from each other.",
    works: "It writes the text in a zigzag and reads it rail by rail.",
    weakness: "Letters only move, and there are few rail counts.",
    steps: ["Try every rail count from 2 to 10.", "Keep the readable one."],
    next: "Change letters as well as moving them.",
    fields: [MESSAGE],
    sample: { text: "We are discovered. Flee at once and take the road through the forest." },
    short: { text: "Go now" },
  },
  {
    cipher: byId("route"),
    attack: "Try every width",
    flaw: "At most 11 keys",
    improved: "The path is a spiral through a grid, which is harder to see than a zigzag.",
    works: "It fills a grid and reads it in a spiral.",
    weakness: "Letters only move, and there are few grid widths.",
    steps: ["Try every width that fills the grid.", "Keep the readable one."],
    next: "Join changing, moving and mixing in one cipher.",
    fields: [MESSAGE],
    sample: { text: "The package is hidden behind the third stone of the old bridge." },
    short: { text: "Run" },
    prepare({ text }, key = { width: String(between(2, 12)) }) {
      need(text, 2);
      const cipher = this.cipher.encrypt(text, key).output;
      return { attack: "widths", loot: { cipher }, key: `Width ${key.width}`, truth: this.cipher.decrypt(cipher, key).output, sees: [["Ciphertext", cipher]] };
    },
  },
];

export type Outcome = "broken" | "partial" | "held";

/** Compares the answer of an attack with the real message, sign by sign. */
export function judge(text: string, truth: string): { outcome: Outcome; share: number } {
  let right = 0;
  for (let i = 0; i < truth.length; i++) if (text[i] === truth[i]) right++;
  const share = truth.length ? right / truth.length : 0;
  // Unknown letters are marked, so 20% is a real leak. A complete guess gets some letters right by accident and needs more.
  const leak = text.length === truth.length && share >= (text.includes(UNKNOWN) ? 0.2 : 0.6);
  return { outcome: share >= 0.95 ? "broken" : leak ? "partial" : "held", share };
}
