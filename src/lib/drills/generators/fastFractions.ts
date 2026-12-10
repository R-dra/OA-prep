import { fmt } from "../../format";
import { buildOptions } from "../options";
import type { Difficulty, Generator } from "../types";

export const FRACTION_LIMITS: Record<Difficulty, { denominators: number[]; maxNumeratorFactor: number }> = {
  easy: { denominators: [2, 4, 5, 8, 10, 20, 25], maxNumeratorFactor: 1 },
  medium: { denominators: [3, 4, 6, 8, 9, 12, 16, 40], maxNumeratorFactor: 1 },
  hard: { denominators: [7, 9, 11, 12, 15, 16, 24, 32, 40], maxNumeratorFactor: 2 },
};

/** Decimal places shown for fraction answers. */
export const FRACTION_DP = 4;

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

export const fastFractionsGenerator: Generator = (rng, difficulty) => {
  const L = FRACTION_LIMITS[difficulty];
  let d: number;
  let n: number;
  do {
    d = rng.pick(L.denominators);
    n = rng.int(1, d * L.maxNumeratorFactor - 1);
  } while (gcd(n, d) !== 1 || n % d === 0);
  const value = n / d;
  const show = (x: number) => fmt(x, FRACTION_DP);
  const { options, correctIndex } = buildOptions(
    rng,
    show(value),
    [
      (n + 1) / d, // numerator off by one
      n / (d + 1), // denominator off by one
      (n - 1) / d,
      n / (d - 1),
      d / n, // flipped fraction
      1 - value, // complement
      value / 10, // decimal point slip
    ]
      .filter((x) => x > 0 && Number.isFinite(x))
      .map(show),
    5,
    (k) => show(value + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.01),
  );
  const recurring = !Number.isInteger(value * 10 ** FRACTION_DP);
  return {
    prompt: `${n}/${d} as a decimal${recurring ? ` (to ${FRACTION_DP} d.p.)` : ""}?`,
    display: { kind: "expression", expression: `${n}/${d}` },
    skills: ["fractions", "decimals"],
    answerText: show(value),
    answerValue: value,
    options,
    correctIndex,
    solution: `${n} ÷ ${d} = ${show(value)}${recurring ? "…" : ""}. ${anchor(n, d)}`,
    meta: { n, d },
  };
};

/** A memory hook for common denominators. */
function anchor(n: number, d: number): string {
  const unit = fmt(1 / d, 4);
  if (n === 1) return `Worth memorising: 1/${d} = ${unit}.`;
  return `Use 1/${d} = ${unit}, then multiply by ${n}.`;
}
