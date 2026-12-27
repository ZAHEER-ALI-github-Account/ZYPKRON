import type { Bytes } from "./bytes";
import type { NodeId } from "./graph";
import { invert, keyedShuffle, prf } from "./prf";

const mod = (value: number, m: number) => ((value % m) + m) % m;

/** Zigzag reading order for n positions on the given number of rails. */
export function railOrder(n: number, rails: number): number[] {
  const rows: number[][] = Array.from({ length: rails }, () => []);
  const cycle = 2 * rails - 2;
  for (let i = 0; i < n; i++) {
    const m = i % cycle;
    rows[Math.min(m, cycle - m)].push(i);
  }
  return rows.flat();
}

/** Fill row by row, read clockwise inward from top-left, skip empty cells. */
export function spiralOrder(n: number, width: number): number[] {
  const out: number[] = [];
  const visit = (r: number, c: number) => {
    const i = r * width + c;
    if (i < n) out.push(i);
  };
  let top = 0;
  let left = 0;
  let bottom = Math.ceil(n / width) - 1;
  let right = width - 1;
  while (top <= bottom && left <= right) {
    for (let c = left; c <= right; c++) visit(top, c);
    for (let r = top + 1; r <= bottom; r++) visit(r, right);
    if (top < bottom) for (let c = right - 1; c >= left; c--) visit(bottom, c);
    if (left < right) for (let r = bottom - 1; r > top; r--) visit(r, left);
    top++;
    left++;
    bottom--;
    right--;
  }
  return out;
}

type Transform = (d: Uint8Array, key: Uint8Array, label: string, decrypt: boolean) => Bytes;

const vigenere: Transform = (d, key, label, decrypt) => {
  const shifts = prf(key, label, 32);
  const sign = decrypt ? -1 : 1;
  return Uint8Array.from(d, (b, i) => mod(b + sign * shifts[i % 32], 256));
};

const keyedTable: Transform = (d, key, label, decrypt) => {
  const forward = keyedShuffle(key, label, 256);
  const table = decrypt ? invert(forward) : forward;
  return Uint8Array.from(d, (b) => table[b]);
};

const playfair: Transform = (d, key, label, decrypt) => {
  const grid = keyedShuffle(key, label, 256);
  const position = invert(grid);
  const step = (v: number) => mod(v + (decrypt ? -1 : 1), 16);
  const out = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i += 2) {
    const a = position[d[i]];
    const b = position[d[i + 1]];
    let r1 = a >> 4;
    let c1 = a & 15;
    let r2 = b >> 4;
    let c2 = b & 15;
    if (r1 === r2 && c1 === c2) {
      r1 = r2 = step(r1);
      c1 = c2 = step(c1);
    } else if (r1 === r2) {
      c1 = step(c1);
      c2 = step(c2);
    } else if (c1 === c2) {
      r1 = step(r1);
      r2 = step(r2);
    } else {
      [c1, c2] = [c2, c1];
    }
    out[i] = grid[16 * r1 + c1];
    out[i + 1] = grid[16 * r2 + c2];
  }
  return out;
};

/** Inverse of an odd number mod 256 (Newton iteration doubles the correct bits each time). */
function inverseMod256(odd: number): number {
  let x = odd;
  for (let i = 0; i < 3; i++) x = mod(x * (2 - odd * x), 256);
  return x;
}

const hill: Transform = (d, key, label, decrypt) => {
  const raw = prf(key, label, 4);
  // The determinant is always odd, so the matrix always has an inverse mod 256.
  let a = raw[0] | 1;
  let b = raw[1] | 1;
  let c = raw[2] & 254;
  let e = raw[3] | 1;
  if (decrypt) {
    const v = inverseMod256(mod(a * e - b * c, 256));
    [a, b, c, e] = [mod(e * v, 256), mod(-b * v, 256), mod(-c * v, 256), mod(a * v, 256)];
  }
  const out = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i += 2) {
    out[i] = (a * d[i] + b * d[i + 1]) % 256;
    out[i + 1] = (c * d[i] + e * d[i + 1]) % 256;
  }
  return out;
};

const reorder =
  (orderFor: (n: number, q: number) => number[]): Transform =>
  (d, key, label, decrypt) => {
    const order = orderFor(d.length, prf(key, label, 1)[0]);
    const out = new Uint8Array(d.length);
    order.forEach((from, to) => {
      if (decrypt) out[from] = d[to];
      else out[to] = d[from];
    });
    return out;
  };

export const TRANSFORMS: Record<NodeId, Transform> = {
  V: vigenere,
  K: keyedTable,
  P: playfair,
  H: hill,
  R: reorder((n, q) => railOrder(n, 2 + (q % 6))),
  O: reorder((n, q) => spiralOrder(n, 3 + (q % 6))),
};

/** VIC chain addition: a forward pass with iv[0], then a backward pass with iv[1]. */
export function vicChain(d: Uint8Array, iv: Uint8Array, decrypt: boolean): Bytes {
  const out = Uint8Array.from(d);
  const last = out.length - 1;
  if (!decrypt) {
    for (let i = 0, v = iv[0]; i <= last; i++) out[i] = v = (out[i] + v) & 255;
    for (let i = last, v = iv[1]; i >= 0; i--) out[i] = v = (out[i] + v) & 255;
    return out;
  }
  for (let i = last, v = iv[1]; i >= 0; i--) {
    const b = out[i];
    out[i] = mod(b - v, 256);
    v = b;
  }
  for (let i = 0, v = iv[0]; i <= last; i++) {
    const b = out[i];
    out[i] = mod(b - v, 256);
    v = b;
  }
  return out;
}
