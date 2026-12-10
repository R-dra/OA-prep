import type { RNG } from "../../rng";
import { type Fraction, frac, fracToString, pow, sub, add, toNumber } from "../../fraction";
import { buildOptions } from "../options";
import type { Difficulty, Generator, SkillTag } from "../types";

export type ProbKind =
  | "dice-sum-eq"
  | "dice-sum-ge"
  | "at-least-one-six"
  | "coins-exact"
  | "urn-same-colour"
  | "cards-both"
  | "three-dice-sum"
  | "cond-coins"
  | "cond-dice"
  | "ev-max"
  | "ev-wait";

export const PROBABILITY_LIMITS: Record<Difficulty, { kinds: ProbKind[]; maxCoins: number; maxRolls: number }> = {
  easy: { kinds: ["dice-sum-eq", "dice-sum-ge", "coins-exact"], maxCoins: 4, maxRolls: 2 },
  medium: {
    kinds: ["dice-sum-eq", "dice-sum-ge", "at-least-one-six", "coins-exact", "urn-same-colour", "cards-both"],
    maxCoins: 5,
    maxRolls: 3,
  },
  hard: {
    kinds: ["at-least-one-six", "urn-same-colour", "cards-both", "three-dice-sum", "cond-coins", "cond-dice", "ev-max", "ev-wait"],
    maxCoins: 5,
    maxRolls: 4,
  },
};

export const CARD_TARGETS = {
  hearts: { label: "hearts", count: 13 },
  aces: { label: "aces", count: 4 },
  red: { label: "red cards", count: 26 },
  face: { label: "face cards (J, Q, K)", count: 12 },
} as const;

/** True for kinds whose answer is a probability (must lie in [0, 1]). */
export const isProbabilityKind = (k: ProbKind) => k !== "ev-max" && k !== "ev-wait";

function choose(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/** Ways to roll `total` with two six-sided dice. */
const twoDiceWays = (total: number) => Math.max(0, 6 - Math.abs(total - 7));

type Built = {
  prompt: string;
  answer: Fraction;
  mistakes: Fraction[];
  solution: string;
  skills: SkillTag[];
  meta: Record<string, unknown>;
};

function build(kind: ProbKind, rng: RNG, d: Difficulty): Built {
  const L = PROBABILITY_LIMITS[d];
  switch (kind) {
    case "dice-sum-eq": {
      const target = rng.int(3, 11);
      const ways = twoDiceWays(target);
      const answer = frac(ways, 36);
      return {
        prompt: `Two fair six-sided dice are rolled. What is the probability that they total exactly ${target}?`,
        answer,
        mistakes: [frac(ways + 1, 36), frac(ways - 1, 36), frac(1, 11), frac(ways, 21), sub(frac(1), answer)],
        solution: `There are 36 equally likely outcomes and ${ways} of them total ${target}, so P = ${ways}/36 = ${fracToString(answer)}.`,
        skills: ["basic-probability"],
        meta: { kind, target },
      };
    }
    case "dice-sum-ge": {
      const target = rng.int(5, 11);
      let ways = 0;
      for (let t = target; t <= 12; t++) ways += twoDiceWays(t);
      const answer = frac(ways, 36);
      return {
        prompt: `Two fair six-sided dice are rolled. What is the probability that the total is at least ${target}?`,
        answer,
        mistakes: [frac(ways - twoDiceWays(target), 36), sub(frac(1), answer), frac(ways + 1, 36), frac(13 - target, 11)],
        solution: `Count outcomes with total ≥ ${target}: ${Array.from({ length: 13 - target }, (_, i) => twoDiceWays(target + i)).join(" + ")} = ${ways} of 36, so P = ${fracToString(answer)}.`,
        skills: ["basic-probability"],
        meta: { kind, target },
      };
    }
    case "at-least-one-six": {
      const rolls = rng.int(2, L.maxRolls);
      const none = pow(frac(5, 6), rolls);
      const answer = sub(frac(1), none);
      return {
        prompt: `A fair die is rolled ${rolls} times. What is the probability of at least one six?`,
        answer,
        mistakes: [frac(rolls, 6), none, pow(frac(1, 6), rolls), sub(frac(1), pow(frac(1, 6), rolls))],
        solution: `Use the complement: P(no six) = (5/6)^${rolls} = ${fracToString(none)}, so P(at least one) = 1 − ${fracToString(none)} = ${fracToString(answer)}.`,
        skills: ["basic-probability", "combinatorics"],
        meta: { kind, rolls },
      };
    }
    case "coins-exact": {
      const n = rng.int(3, L.maxCoins);
      const k = rng.int(1, n - 1);
      const ways = choose(n, k);
      const total = 2 ** n;
      const answer = frac(ways, total);
      return {
        prompt: `A fair coin is tossed ${n} times. What is the probability of exactly ${k} head${k === 1 ? "" : "s"}?`,
        answer,
        mistakes: [frac(1, total), frac(k, n), frac(1, n + 1), frac(ways + 1, total), frac(Math.min(ways * 2, total - 1), total)],
        solution: `There are 2^${n} = ${total} sequences, and C(${n},${k}) = ${ways} have exactly ${k} heads, so P = ${ways}/${total} = ${fracToString(answer)}.`,
        skills: ["combinatorics"],
        meta: { kind, n, k },
      };
    }
    case "urn-same-colour": {
      const r = rng.int(2, 7);
      const b = rng.int(2, 7);
      const n = r + b;
      const answer = frac(r * (r - 1) + b * (b - 1), n * (n - 1));
      const withReplacement = frac(r * r + b * b, n * n);
      return {
        prompt: `A bag holds ${r} red and ${b} blue balls. Two are drawn without replacement. What is the probability they are the same colour?`,
        answer,
        mistakes: [withReplacement, sub(frac(1), answer), frac(r * (r - 1), n * (n - 1)), frac(1, 2)],
        solution: `P(both red) = ${r}/${n} × ${r - 1}/${n - 1}, P(both blue) = ${b}/${n} × ${b - 1}/${n - 1}. Add them: (${r * (r - 1)} + ${b * (b - 1)})/${n * (n - 1)} = ${fracToString(answer)}.`,
        skills: ["basic-probability", "combinatorics"],
        meta: { kind, red: r, blue: b },
      };
    }
    case "cards-both": {
      const key = rng.pick(Object.keys(CARD_TARGETS) as (keyof typeof CARD_TARGETS)[]);
      const { label, count } = CARD_TARGETS[key];
      const answer = frac(count * (count - 1), 52 * 51);
      return {
        prompt: `Two cards are dealt from a standard 52-card deck. What is the probability that both are ${label}?`,
        answer,
        mistakes: [frac(count * count, 52 * 52), frac(count * 2, 52), frac(count, 52), frac(count * (count - 1), 52 * 52)],
        solution: `First card: ${count}/52. Second, without replacement: ${count - 1}/51. Multiply: ${count * (count - 1)}/${52 * 51} = ${fracToString(answer)}.`,
        skills: ["basic-probability", "combinatorics"],
        meta: { kind, target: key },
      };
    }
    case "three-dice-sum": {
      const target = rng.int(4, 10);
      // Convolve the two-dice distribution with one more die.
      let ways = 0;
      for (let third = 1; third <= 6; third++) ways += twoDiceWays(target - third);
      const answer = frac(ways, 216);
      return {
        prompt: `Three fair six-sided dice are rolled. What is the probability the total is exactly ${target}?`,
        answer,
        mistakes: [frac(ways + 3, 216), frac(ways - 3, 216), frac(twoDiceWays(target), 36), frac(1, 16), frac(ways, 108)],
        solution: `Count ordered outcomes: for each value of the third die, count two-dice ways to make the rest. That gives ${ways} of 216, so P = ${fracToString(answer)}.`,
        skills: ["combinatorics"],
        meta: { kind, target },
      };
    }
    case "cond-coins": {
      const n = rng.int(2, L.maxCoins - 1);
      const m = rng.int(1, n);
      const total = 2 ** n;
      const ways = choose(n, m);
      const answer = frac(ways, total - 1);
      const unconditional = frac(ways, total);
      return {
        prompt: `${n} fair coins are tossed. Given that at least one is heads, what is the probability that exactly ${m} ${m === 1 ? "is" : "are"} heads?`,
        answer,
        mistakes: [unconditional, frac(1, n), frac(ways, total - 2), frac(Math.max(ways - 1, 1), total - 1)],
        solution: `Conditioning removes the all-tails outcome, leaving ${total - 1} equally likely sequences. ${ways} of them have exactly ${m} heads, so P = ${fracToString(answer)}.`,
        skills: ["conditional-probability"],
        meta: { kind, n, m },
      };
    }
    case "cond-dice": {
      const s = rng.int(7, 10);
      let given = 0;
      let both = 0;
      for (let t = s; t <= 12; t++) {
        given += twoDiceWays(t);
        // Pairs totalling t that include a six: (6, t−6) and (t−6, 6); a double six counts once.
        if (t >= 7) both += t === 12 ? 1 : 2;
      }
      const answer = frac(both, given);
      return {
        prompt: `Two fair dice are rolled and the total is at least ${s}. What is the probability that at least one die shows a six?`,
        answer,
        mistakes: [frac(11, 36), frac(both, 36), frac(given, 36), frac(both - 1, given), frac(1, 6)],
        solution: `Outcomes with total ≥ ${s}: ${given}. Of these, ${both} contain a six. P = ${both}/${given} = ${fracToString(answer)}.`,
        skills: ["conditional-probability"],
        meta: { kind, s },
      };
    }
    case "ev-max": {
      const n = rng.pick([4, 6, 8]);
      // E[max] = Σ k · P(max = k), with P(max = k) = (k² − (k−1)²)/n².
      let num = 0;
      for (let k = 1; k <= n; k++) num += k * (2 * k - 1);
      const answer = frac(num, n * n);
      return {
        prompt: `Two fair ${n}-sided dice (faces 1–${n}) are rolled. What is the expected value of the larger roll?`,
        answer,
        mistakes: [frac(n + 1, 2), frac(n, 1), add(frac(n + 1, 2), frac(1, 2)), frac(num + n, n * n)],
        solution: `P(max = k) = (2k − 1)/${n * n}. So E[max] = Σ k(2k − 1)/${n * n} = ${num}/${n * n} = ${fracToString(answer)} ≈ ${toNumber(answer).toFixed(2)}.`,
        skills: ["expected-value"],
        meta: { kind, n },
      };
    }
    case "ev-wait": {
      const n = rng.pick([4, 6, 8, 10]);
      const k = rng.int(Math.ceil(n / 2), n);
      const success = n - k + 1;
      const answer = frac(n, success);
      return {
        prompt: `A fair ${n}-sided die (faces 1–${n}) is rolled until it shows ${k} or more. What is the expected number of rolls?`,
        answer,
        mistakes: [frac(n - success, success), frac(success, n), frac(n, success + 1), frac(n + 1, success)],
        solution: `Each roll succeeds with p = ${success}/${n}. The number of rolls is geometric, so E = 1/p = ${fracToString(answer)}.`,
        skills: ["expected-value"],
        meta: { kind, n, k },
      };
    }
  }
}

const inUnit = (f: Fraction) => f.n >= 0 && f.n <= f.d;

export const probabilityGenerator: Generator = (rng, difficulty) => {
  const kind = rng.pick(PROBABILITY_LIMITS[difficulty].kinds);
  const b = build(kind, rng, difficulty);
  const prob = isProbabilityKind(kind);
  const valid = (f: Fraction) => f.d > 0 && f.n >= 0 && (!prob || inUnit(f));
  const { options, correctIndex } = buildOptions(
    rng,
    fracToString(b.answer),
    b.mistakes.filter(valid).map(fracToString),
    5,
    (k) => {
      // Near-miss numerators over the same denominator.
      const delta = Math.ceil(k / 2) * (k % 2 ? 1 : -1);
      const f = frac(Math.max(0, b.answer.n + delta), b.answer.d);
      return valid(f) ? fracToString(f) : fracToString(frac(k, 2 * k + b.answer.d));
    },
  );
  return {
    prompt: b.prompt,
    display: { kind: "text" },
    skills: b.skills,
    answerText: fracToString(b.answer),
    answerValue: toNumber(b.answer),
    options,
    correctIndex,
    solution: b.solution,
    meta: { ...b.meta, answer: b.answer },
  };
};
