export type Matrix = number[][];

const mod = (v: number, m: number) => ((v % m) + m) % m;

const minor = (m: Matrix, row: number, col: number): Matrix => m.filter((_, r) => r !== row).map((line) => line.filter((_, c) => c !== col));

const determinant = (m: Matrix, n: number): number =>
  m.length === 1 ? mod(m[0][0], n) : mod(m[0].reduce((sum, v, c) => sum + (c % 2 ? -1 : 1) * v * determinant(minor(m, 0, c), n), 0), n);

/** The inverse of a matrix mod n, or null if its determinant shares a factor with n. */
export function invertMatrix(m: Matrix, n: number): Matrix | null {
  const det = determinant(m, n);
  let scale = 1;
  while (scale < n && mod(det * scale, n) !== 1) scale++;
  if (scale === n) return null;
  return m.map((line, r) => line.map((_, c) => mod(((r + c) % 2 ? -1 : 1) * determinant(minor(m, c, r), n) * scale, n)));
}

export const multiply = (a: Matrix, b: Matrix, n: number): Matrix =>
  a.map((line) => b[0].map((_, c) => mod(line.reduce((sum, v, i) => sum + v * b[i][c], 0), n)));
