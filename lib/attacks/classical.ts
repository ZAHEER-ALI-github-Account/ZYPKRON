/** Attacks on the twelve classical ciphers. Each one gets only the texts in `Loot`, never the key. */
import { splitPairs } from "@/lib/ciphers/playfair";
import { railFence } from "@/lib/ciphers/rail-fence";
import { route } from "@/lib/ciphers/route";
import { vic } from "@/lib/ciphers/vic";
import { fromHex, toHex, utf8 } from "@/lib/graphlock/bytes";
import { codes, coincidence, countLetters, ENGLISH, fluency, generator, letters, LETTER_SHARE, score } from "./english";
import { invertMatrix, multiply, type Matrix } from "./matrix";
import { UNKNOWN, type Attack, type Evidence, type Finding } from "./types";

const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const start = (text: string) => (text.length > 46 ? `${text.slice(0, 46)}…` : text);
const DOUBT = "The best answer does not look like English. The text is probably too short for this attack.";
const doubt = (text: ArrayLike<number>) => (fluency(text) < ENGLISH ? [DOUBT] : []);

/** Puts new letters into the places of the old ones, so that spaces and full stops stay. */
function fill(pattern: string, list: string) {
  let i = 0;
  return pattern.toUpperCase().replace(/[A-Z]/g, () => list[i++]);
}

/** 1. Caesar: 25 keys are not many. */
export const shifts: Attack = ({ cipher }, report) => {
  const text = codes(cipher);
  const all = Array.from({ length: 25 }, (_, i) => {
    const plain = text.map((c) => (c + 25 - i) % 26);
    report({ done: i + 1, total: 25, unit: "shifts", text: fill(cipher, letters(plain)) });
    return { shift: i + 1, plain, value: score(plain) };
  });
  const best = all.reduce((a, b) => (b.value > a.value ? b : a));
  return {
    text: fill(cipher, letters(best.plain)),
    key: `Shift ${best.shift}`,
    evidence: [
      { kind: "tries", title: "All 25 shifts", rows: all.map((t) => ({ label: String(t.shift), text: start(letters(t.plain)), best: t === best })) },
    ],
    notes: doubt(best.plain),
  };
};

/** 2. ROT-13: the second half turn brings the text back. */
export const again: Attack = ({ cipher }, report) => {
  const plain = codes(cipher).map((c) => (c + 13) % 26);
  report({ done: 1, total: 1, unit: "try" });
  return {
    text: fill(cipher, letters(plain)),
    key: "There is no key",
    evidence: [{ kind: "lines", title: "The same step again", lines: [start(letters(codes(cipher))), start(letters(plain))] }],
    notes: [],
  };
};

/** Finds the letter table by climbing: swap two letters, and keep the swap if the text looks more English. */
function climb(text: Uint8Array, report: Parameters<Attack>[1], show: (plain: string) => string) {
  const random = generator();
  const byCount = countLetters(text).map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]);
  const common = LETTER_SHARE.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0]);
  const first = new Uint8Array(26);
  byCount.forEach(([, c], rank) => (first[c] = common[rank][1]));

  const CLIMBS = 80;
  let best = { map: first, value: -Infinity };
  let hits = 0;
  let n = 0;
  while (n < CLIMBS && hits < 4) {
    // The first climb starts from the letter counts. The others start from a shaken copy of the best table.
    const map = Uint8Array.from(n % 4 === 3 ? first : best.map);
    for (let i = 0; n > 0 && i < (n % 4 === 3 ? 40 : 9); i++) {
      const [a, b] = [random(26), random(26)];
      [map[a], map[b]] = [map[b], map[a]];
    }
    let value = score(text, map);
    for (let better = true; better; ) {
      better = false;
      for (let a = 0; a < 25; a++) {
        for (let b = a + 1; b < 26; b++) {
          [map[a], map[b]] = [map[b], map[a]];
          const next = score(text, map);
          if (next > value + 1e-6) {
            value = next;
            better = true;
          } else [map[a], map[b]] = [map[b], map[a]];
        }
      }
    }
    n++;
    if (value > best.value + 1e-3) {
      best = { map, value };
      hits = 1;
    } else if (value > best.value - 1e-3) hits++;
    report({ done: n, total: CLIMBS, unit: "climbs", text: show(letters(text.map((c) => best.map[c]))) });
  }
  return { map: best.map, climbs: n };
}

function substitution(cipher: string, report: Parameters<Attack>[1]) {
  const text = codes(cipher);
  const { map, climbs } = climb(text, report, (plain) => fill(cipher, plain));
  const seen = countLetters(text);
  // The key as the Lab shows it: which cipher letter stands for A, for B, and so on.
  const table = [...A].map((_, plain) => {
    const c = map.indexOf(plain);
    return seen[c] ? A[c] : UNKNOWN;
  });
  const plain = text.map((c) => map[c]);
  const missing = table.filter((c) => c === UNKNOWN).length;
  return {
    plain,
    table: table.join(""),
    finding: {
      text: fill(cipher, letters(plain)),
      key: table.join(""),
      evidence: [{ kind: "map", title: "The recovered alphabet", cells: [...A].map((c, i) => [c, table[i]]) }] as Evidence[],
      notes: [
        `${climbs} climbs were enough. The best result came back again and again.`,
        ...(missing ? [`${missing} letters of the alphabet never appear in this text, so their place in the key stays open.`] : []),
        ...doubt(plain),
      ],
    } satisfies Finding,
  };
}

/** 3. Any letter table. */
export const table: Attack = ({ cipher }, report) => substitution(cipher, report).finding;

/** 4. A letter table that starts with a keyword: the rest of the alphabet follows in order, and that shows the word. */
export const keywordTable: Attack = ({ cipher }, report) => {
  const { finding, table } = substitution(cipher, report);
  for (let size = 1; size < 26; size++) {
    const word = table.slice(0, size);
    if (word.includes(UNKNOWN)) break;
    const full = [...new Set(word + A)].join("");
    if ([...table].every((c, i) => c === UNKNOWN || c === full[i])) {
      return {
        ...finding,
        key: `Keyword ${word}`,
        notes: [`After ${word} the alphabet simply goes on in order. That gives the keyword away, without repeated letters.`, ...finding.notes],
      };
    }
  }
  return { ...finding, notes: ["The keyword itself could not be read from the table, but the text does not need it.", ...finding.notes] };
};

/** 5. Homophonic: known text writes the code table for us. */
export const codeBook: Attack = ({ knownCipher, known, cipher }, report) => {
  const from = knownCipher.match(/\d\d/g) ?? [];
  const plain = letters(codes(known));
  const book = new Map<string, string>();
  from.forEach((code, i) => plain[i] && book.set(code, plain[i]));
  const target = cipher.match(/\d\d/g) ?? [];
  const text = target.map((code) => book.get(code) ?? UNKNOWN).join("");
  report({ done: from.length, total: from.length, unit: "codes", text });
  const read = [...text].filter((c) => c !== UNKNOWN).length;
  return {
    text,
    key: `${book.size} of 100 codes`,
    evidence: [
      {
        kind: "map",
        title: "The code table so far",
        cells: Array.from({ length: 100 }, (_, i) => String(i).padStart(2, "0")).map((c) => [c, book.get(c) ?? UNKNOWN]),
      },
    ],
    notes: [
      `${read} of ${target.length} letters of the second message can be read at once.`,
      "Every further message that becomes known fills more of the table. The missing codes are rare letters, or codes that were not picked yet.",
    ],
  };
};

/** 6. Playfair: a pair always becomes the same pair, and a reversed pair becomes the reversed pair. */
export const pairs: Attack = ({ cipher, known }, report) => {
  const secret = splitTwo(letters(codes(cipher)));
  // The last known pair may be cut in half, so it is not trusted.
  const plain = splitPairs(letters(codes(known)).replaceAll("J", "I")).slice(0, -1);
  const count = new Map<string, number>();
  secret.forEach((p) => count.set(p, (count.get(p) ?? 0) + 1));
  const turned = [...count.keys()].filter((p) => p < flip(p) && count.has(flip(p)));
  const repeated = [...count].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]);

  const book = new Map<string, string>();
  plain.forEach((p, i) => {
    if (!secret[i]) return;
    book.set(secret[i], p);
    book.set(flip(secret[i]), flip(p));
  });
  const text = secret.map((p) => book.get(p) ?? UNKNOWN + UNKNOWN).join("");
  report({ done: secret.length, total: secret.length, unit: "pairs", text });
  const rest = secret.slice(plain.length);
  const open = rest.filter((p) => book.has(p)).length;
  return {
    text,
    key: null,
    evidence: [
      {
        kind: "lines",
        title: "What the pairs give away without any known text",
        lines: [
          `Repeated pairs:  ${repeated.slice(0, 7).map(([p, n]) => `${p} x${n}`).join("  ") || "none"}`,
          `Reversed pairs:  ${turned.slice(0, 7).map((p) => `${p}/${flip(p)}`).join("  ") || "none"}`,
        ],
      },
      { kind: "map", title: "Pairs that are known now", cells: [...book].filter(([c]) => count.has(c)).slice(0, 40) },
    ],
    notes: [
      `The known part gave ${book.size} pairs, half of them only by turning a pair around. With them, ${open} of the ${rest.length} pairs after the known part can be read.`,
      "This is a leak and not a full break. The 5x5 square itself was not recovered.",
    ],
  };
};
const flip = (pair: string) => pair[1] + pair[0];
const splitTwo = (text: string) => text.match(/../g) ?? [];

/** Every way to choose `size` numbers below `n`, in order. */
function* choose(n: number, size: number, from = 0): Generator<number[]> {
  if (size === 0) return yield [];
  for (let i = from; i <= n - size; i++) for (const rest of choose(n, size - 1, i + 1)) yield [i, ...rest];
}

/** 7. Hill: known text turns the cipher into a set of linear equations. */
export const matrix: Attack = ({ cipher, known }, report) => {
  const [secret, plain] = [codes(cipher), codes(known)];
  const lines: string[] = [];
  let blocked = 0;
  for (const size of [2, 3]) {
    const block = (text: Uint8Array, i: number) => Array.from(text.subarray(i * size, (i + 1) * size));
    const n = Math.floor(Math.min(plain.length, secret.length) / size);
    let inverse: Matrix | null = null;
    let tried = 0;
    let picked: number[] = [];
    for (const set of choose(n, size)) {
      tried++;
      // The chosen blocks are the columns of the matrix.
      const P = Array.from({ length: size }, (_, r) => set.map((b) => plain[b * size + r]));
      inverse = invertMatrix(P, 26);
      picked = set;
      if (inverse) break;
    }
    report({ done: size - 1, total: 2, unit: "matrix sizes" });
    if (!inverse) {
      blocked++;
      lines.push(`${size}x${size}: ${tried} sets of known blocks tried, and none has an inverse mod 26.`);
      continue;
    }
    const C = Array.from({ length: size }, (_, r) => picked.map((b) => secret[b * size + r]));
    const K = multiply(C, inverse, 26);
    const fits = Array.from({ length: n }, (_, i) => i).filter((i) => {
      const want = block(secret, i);
      return multiply(K, block(plain, i).map((v) => [v]), 26).every(([v], r) => v === want[r]);
    }).length;
    const back = invertMatrix(K, 26);
    const works = fits === n && back !== null && secret.length % size === 0;
    lines.push(`${size}x${size}: solved from blocks ${picked.map((b) => b + 1).join(", ")}. It fits ${fits} of ${n} known blocks${works ? "." : ", so it is wrong."}`);
    if (!works) continue;
    const out = Array.from({ length: secret.length / size }, (_, i) => multiply(back, block(secret, i).map((v) => [v]), 26).map(([v]) => v)).flat();
    return {
      text: letters(out),
      key: `Matrix ${letters(K.flat())}`,
      evidence: [
        { kind: "lines", title: "Solving for the matrix", lines },
        { kind: "lines", title: "The recovered key matrix", lines: K.map((row) => row.map((v) => String(v).padStart(2)).join("  ")) },
      ],
      notes: doubt(out),
    };
  }
  return {
    text: "",
    key: null,
    evidence: [{ kind: "lines", title: "Solving for the matrix", lines }],
    notes: [
      blocked
        ? "The known text gives no inverse. The determinant always shares a factor with 26, so the equations have more than one answer. The attack needs other known text."
        : "No matrix fits all known blocks.",
    ],
  };
};

/** 8. Vigenere: the length of the keyword first, then one small Caesar cipher for each of its letters. */
export const keyLength: Attack = ({ cipher }, report) => {
  const text = codes(cipher);
  const longest = Math.min(16, Math.max(1, Math.floor(text.length / 6)));
  const column = (size: number, at: number) => text.filter((_, i) => i % size === at);
  const lengths = Array.from({ length: longest }, (_, i) => {
    const size = i + 1;
    let sum = 0;
    for (let at = 0; at < size; at++) sum += coincidence(countLetters(column(size, at)));
    return { size, value: sum / size };
  });
  const solve = (size: number) => {
    const key = Array.from({ length: size }, (_, at) => {
      const counts = countLetters(column(size, at));
      const fit = Array.from({ length: 26 }, (_, k) => LETTER_SHARE.reduce((sum, share, l) => sum + share * counts[(l + k) % 26], 0));
      return fit.indexOf(Math.max(...fit));
    });
    const open = () => text.map((c, i) => (c + 26 - key[i % size]) % 26);
    let value = score(open());
    // Each letter of the key is checked once more against the whole text.
    for (let better = true; better; ) {
      better = false;
      for (let at = 0; at < size; at++) {
        for (let k = 0; k < 26; k++) {
          const old = key[at];
          key[at] = k;
          const next = score(open());
          if (next > value + 1e-6) {
            value = next;
            better = true;
          } else key[at] = old;
        }
      }
    }
    return { key, plain: open(), value };
  };
  const likely = [...lengths].sort((a, b) => b.value - a.value).slice(0, 5);
  let best: ReturnType<typeof solve> | null = null;
  likely.forEach(({ size }, i) => {
    const next = solve(size);
    // A longer key always fits a little better, so it has to win clearly.
    if (!best || next.value - next.key.length * 3 > best.value - best.key.length * 3) best = next;
    report({ done: i + 1, total: likely.length, unit: "likely key lengths", text: fill(cipher, letters(best.plain)) });
  });
  const { key, plain } = best!;
  const period = key.findIndex((_, p) => p > 0 && key.length % p === 0 && key.every((k, i) => k === key[i % p]));
  const word = letters(period > 0 ? key.slice(0, period) : key);
  return {
    text: fill(cipher, letters(plain)),
    key: `Keyword ${word}`,
    evidence: [
      {
        kind: "bars",
        title: "Index of coincidence for each key length",
        label: "Key length",
        bars: lengths.map((l) => ({ label: String(l.size), value: l.value, on: l.size === word.length })),
        line: { value: 0.066, label: "English" },
      },
    ],
    notes: [`Split into ${word.length} column${word.length === 1 ? "" : "s"}, the letter counts look like English again. Each column is then only a Caesar cipher.`, ...doubt(plain)],
  };
};

const READABLE = /^[A-Za-z0-9 .,;:'"!?()-]*$/;
const ascii = (bytes: Uint8Array) => String.fromCharCode(...bytes);

/** Moves a known word along two ciphertexts that used the same key. The key itself drops out of the XOR. */
export function dragWord(first: Uint8Array, second: Uint8Array, word: string, report: Parameters<Attack>[1]) {
  const size = Math.min(first.length, second.length);
  const both = first.subarray(0, size).map((b, i) => b ^ second[i]);
  const crib = utf8(word);
  const places = Math.max(0, size - crib.length + 1);
  const found: { at: number; text: string; value: number }[] = [];
  for (let at = 0; at < places; at++) {
    const text = ascii(crib.map((b, i) => b ^ both[at + i]));
    if (!READABLE.test(text)) continue;
    const list = codes(text);
    // Letters should look like English, and most signs should be letters or spaces.
    const plain = text.replace(/[^a-z ]/g, "").length / text.length;
    found.push({ at, text, value: (list.length >= 4 ? fluency(list) : -7) + plain * 3 });
  }
  report({ done: places, total: places, unit: "places" });
  found.sort((a, b) => b.value - a.value);
  return { found, places, size, crib };
}

/** 9. Vernam: nothing to do against a key that is used once. A key that is used twice cancels itself out. */
export const reusedKey: Attack = ({ first, second, word }, report) => {
  const [a, b] = [fromHex(first), fromHex(second)];
  const { found, places, size, crib } = dragWord(a, b, word, report);
  // One ciphertext alone fits every message of its length. Here are two of them, with the keys that prove it.
  const part = a.subarray(0, 22);
  const readings = ["everything went well.  ", "nothing went as planned"].map((m) => utf8(m).subarray(0, part.length));
  const single: Evidence = {
    kind: "lines",
    title: "One ciphertext alone: every text fits",
    lines: [
      `Ciphertext   ${toHex(part)}`,
      ...readings.flatMap((m) => [`With the key ${toHex(m.map((v, i) => v ^ part[i]))}`, `it says      "${ascii(m)}"`]),
    ],
  };
  const best = found[0];
  if (!best || crib.length < 4) {
    return {
      text: "",
      key: null,
      evidence: [single],
      notes: [`The known words were tried in ${places} places, and none of them gave readable text. They must really be in the first message, and be at least 4 letters long.`],
    };
  }
  const text = UNKNOWN.repeat(best.at) + best.text + UNKNOWN.repeat(size - best.at - crib.length);
  return {
    text,
    key: `Bytes ${best.at + 1} to ${best.at + crib.length}: ${toHex(crib.map((v, i) => v ^ a[best.at + i]))}`,
    evidence: [
      single,
      { kind: "tries", title: "The known words in every place", rows: found.slice(0, 6).map((f) => ({ label: `At ${f.at + 1}`, text: f.text, best: f === best })), more: places - Math.min(6, found.length) },
    ],
    notes: [
      `The known words showed ${crib.length} letters of the other message, and the same part of the key.`,
      "With one ciphertext alone there is nothing to find, because every message of the same length is equally possible.",
    ],
  };
};

/** 10. VIC, short version: ciphertext minus known digits is the key, and it repeats. */
export const repeatingDigits: Attack = ({ cipher, known }, report) => {
  const plain = vic.encrypt(known, { digits: "0" }).output;
  const size = Math.min(plain.length, cipher.length);
  const stream = Array.from({ length: size }, (_, i) => (+cipher[i] - +plain[i] + 10) % 10);
  let period = 1;
  while (period < size && !stream.every((d, i) => d === stream[i % period])) period++;
  report({ done: period, total: size, unit: "key lengths" });
  const lines = [`Ciphertext  ${cipher.slice(0, size)}`, `Known text  ${plain.slice(0, size)}`, `Difference  ${stream.join("")}`];
  const evidence: Evidence[] = [{ kind: "lines", title: "Subtract the known digits", lines }];
  if (size < 2 || period >= size) {
    return { text: "", key: null, evidence, notes: ["The difference does not repeat inside the known part, so the length of the key is not clear. The attack needs more known text."] };
  }
  const digits = stream.slice(0, period).join("");
  let text = "";
  try {
    text = vic.decrypt(cipher, { digits }).output;
  } catch {
    return { text: "", key: null, evidence, notes: ["The digits seemed to repeat, but the rest of the message does not fit. The attack needs more known text."] };
  }
  return {
    text,
    key: `Digits ${digits}`,
    evidence,
    notes: [
      `The difference repeats after ${period} digit${period > 1 ? "s" : ""}. The checkerboard is public, so nothing else was missing.`,
      ...doubt(codes(text)),
    ],
  };
};

function tryAll(label: string, unit: string, options: number[], open: (n: number) => string): Attack {
  return (_, report) => {
    const all = options.map((n, i) => {
      const text = open(n);
      report({ done: i + 1, total: options.length, unit, text });
      return { n, text, value: score(codes(text)) };
    });
    if (all.length === 0) return { text: "", key: null, evidence: [], notes: ["No size fits this number of letters."] };
    const best = all.reduce((a, b) => (b.value > a.value ? b : a));
    return {
      text: best.text,
      key: `${label} ${best.n}`,
      evidence: [{ kind: "tries", title: `Every ${label.toLowerCase()}`, rows: all.map((t) => ({ label: String(t.n), text: start(t.text), best: t === best })) }],
      notes: doubt(codes(best.text)),
    };
  };
}
const from = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

/** 11. Rail Fence: nine rail counts. */
export const rails: Attack = (loot, report) =>
  tryAll("Rail count", "rail counts", from(2, 10), (n) => railFence.decrypt(loot.cipher, { rails: String(n) }).output)(loot, report);

/** 12. Route: eleven widths, and only those that fill the grid are possible. */
export const widths: Attack = (loot, report) =>
  tryAll("Width", "widths", from(2, 12).filter((n) => codes(loot.cipher).length % n === 0), (n) => route.decrypt(loot.cipher, { width: String(n) }).output)(loot, report);
