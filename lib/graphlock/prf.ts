import { hmac } from "@noble/hashes/hmac.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { concat, utf8, type Bytes } from "./bytes";

export const hmacSha256 = (key: Uint8Array, data: Uint8Array): Uint8Array =>
  hmac(sha256, key, data);

/** Counter-mode HMAC-SHA256: block i = HMAC(key, label | "|" | i as 4 big-endian bytes). */
export function prf(key: Uint8Array, label: string, length: number): Bytes {
  const input = concat(utf8(`${label}|`), new Uint8Array(4));
  const counter = new DataView(input.buffer, input.length - 4);
  const out = new Uint8Array(length);
  for (let i = 0; i * 32 < length; i++) {
    counter.setUint32(0, i);
    out.set(hmacSha256(key, input).subarray(0, length - i * 32), i * 32);
  }
  return out;
}

/** Fisher-Yates shuffle of 0..n-1 driven by the prf. */
export function keyedShuffle(key: Uint8Array, label: string, n: number): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  const stream = prf(key, label, 4 * n);
  const view = new DataView(stream.buffer);
  for (let i = n - 1; i > 0; i--) {
    const j = view.getUint32(4 * i) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function invert(order: number[]): number[] {
  const out = new Array<number>(order.length);
  order.forEach((v, i) => (out[v] = i));
  return out;
}
