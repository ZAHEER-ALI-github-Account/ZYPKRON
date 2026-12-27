import { expect } from "vitest";
import vectorFile from "../vectors.json";
import { fromHex } from "@/lib/graphlock/bytes";
import { decryptMessage, encryptMessage } from "@/lib/graphlock/envelope";

export { vectorFile };

export const vectors = vectorFile.vectors.map((v) => ({
  ...v,
  salt: fromHex(v.saltHex),
  iv: v.ivHex ? fromHex(v.ivHex) : null,
}));

export function randomBytes(n: number) {
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i += 65536) crypto.getRandomValues(out.subarray(i, i + 65536));
  return out;
}

/** Runs jobs a few at a time so the computer is not overloaded. */
export async function inBatches<T>(items: T[], job: (item: T) => Promise<unknown>, size = 4) {
  for (let i = 0; i < items.length; i += size) await Promise.all(items.slice(i, i + size).map(job));
}

/** Encrypts and decrypts random text of each length, through the full message format. */
export async function checkFormatLengths(from: number, to: number) {
  const lengths = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  let checked = 0;
  await inBatches(lengths, async (n) => {
    const text = Array.from(randomBytes(n), (b) => String.fromCharCode(32 + (b % 95))).join("");
    const { token } = await encryptMessage(text, "round-trip-pw", n % 2 === 0);
    expect((await decryptMessage(token, "round-trip-pw")).text).toBe(text);
    checked++;
  });
  expect(checked).toBe(lengths.length);
}
