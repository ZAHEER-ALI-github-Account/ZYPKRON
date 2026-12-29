import * as classical from "./classical";
import * as graphlock from "./graphlock";
import type { Attack, Finding, Loot, Progress } from "./types";

const { shifts, again, table, keywordTable, codeBook, pairs, matrix, keyLength, reusedKey, repeatingDigits, rails, widths } = classical;
const { byteShifts, byteFrequency, byteKeyLength, linearSolve, reusedPassword, changedText, commonPasswords } = graphlock;

export const ATTACKS = {
  shifts, again, table, keywordTable, codeBook, pairs, matrix, keyLength, reusedKey, repeatingDigits, rails, widths,
  byteShifts, byteFrequency, byteKeyLength, linearSolve, reusedPassword, changedText, commonPasswords,
} satisfies Record<string, Attack>;

export type AttackName = keyof typeof ATTACKS;
export interface Report extends Finding {
  /** Measured around the attack itself, in milliseconds. */
  ms: number;
  /** What was tried, at the end. */
  tried: Progress | null;
}

export async function runAttack(name: AttackName, loot: Loot, onProgress: (p: Progress) => void = () => {}): Promise<Report> {
  let tried: Progress | null = null;
  const begin = performance.now();
  const finding = await ATTACKS[name](loot, (p) => {
    tried = p;
    onProgress(p);
  });
  return { ...finding, ms: performance.now() - begin, tried };
}
