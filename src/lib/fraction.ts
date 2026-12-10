/** Minimal exact fraction type for probability answers. */
export type Fraction = { n: number; d: number };

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function frac(n: number, d = 1): Fraction {
  if (d === 0) throw new Error("frac: zero denominator");
  if (!Number.isInteger(n) || !Number.isInteger(d)) throw new Error(`frac: non-integer ${n}/${d}`);
  const sign = d < 0 ? -1 : 1;
  const g = gcd(n, d) || 1;
  return { n: (sign * n) / g, d: (sign * d) / g };
}

export const add = (a: Fraction, b: Fraction) => frac(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Fraction, b: Fraction) => frac(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Fraction, b: Fraction) => frac(a.n * b.n, a.d * b.d);
export const div = (a: Fraction, b: Fraction) => frac(a.n * b.d, a.d * b.n);
export const eq = (a: Fraction, b: Fraction) => a.n * b.d === b.n * a.d;
export const pow = (a: Fraction, k: number) => frac(a.n ** k, a.d ** k);
export const toNumber = (a: Fraction) => a.n / a.d;

export function fracToString(a: Fraction): string {
  return a.d === 1 ? `${a.n}` : `${a.n}/${a.d}`;
}
