import type { ScoringRule } from "./types";

export type Outcome = "correct" | "wrong" | "skipped";
export type Graded = { outcome: Outcome; marks: number };

export const NEGATIVE_MARKING_PENALTY = 0.25;

/** Rules that give partial credit per question (0–1) instead of right/wrong marks. */
export const PARTIAL_SCORING: readonly ScoringRule[] = ["interval-ratio", "market-width", "log-distance", "rank-distance", "arb-found"];

/** Marks for a right/wrong/skipped answer under the simple rules. */
export function marksFor(rule: ScoringRule, outcome: Outcome): number {
  if (outcome === "correct") return 1;
  if (outcome === "skipped") return 0;
  switch (rule) {
    case "plus-minus":
      return -1;
    case "negative-marking":
      return -NEGATIVE_MARKING_PENALTY;
    default:
      return 0;
  }
}

export function totalScore(rule: ScoringRule, outcomes: Outcome[]): number {
  return outcomes.reduce((s, o) => s + marksFor(rule, o), 0);
}

/** Sum of per-answer marks, falling back to the rule for older records without marks. */
export function sumMarks(rule: ScoringRule, answers: { outcome: Outcome; marks?: number }[]): number {
  const total = answers.reduce((s, a) => s + (a.marks ?? marksFor(rule, a.outcome)), 0);
  return Math.round(total * 1000) / 1000;
}

/**
 * Confidence interval: 0 if it misses the truth, otherwise low/high
 * (1 for a perfect point guess, falling towards 0 as the range widens).
 * Ranges must be positive, since every Intervals quantity is positive.
 */
export function intervalMarks(low: number, high: number, truth: number): Graded {
  if (!(low > 0) || !(high >= low)) return { outcome: "wrong", marks: 0 };
  if (truth < low || truth > high) return { outcome: "wrong", marks: 0 };
  return { outcome: "correct", marks: Math.round((low / high) * 1000) / 1000 };
}

/**
 * Market quote: 0 if the true value falls outside [bid, ask], otherwise
 * 1 − width/scale, so a tight market that captures the value scores best.
 */
export function marketMarks(bid: number, ask: number, truth: number, scale: number): Graded {
  if (!(ask >= bid)) return { outcome: "wrong", marks: 0 };
  if (truth < bid || truth > ask) return { outcome: "wrong", marks: 0 };
  return { outcome: "correct", marks: Math.round(Math.max(0, 1 - (ask - bid) / scale) * 1000) / 1000 };
}

/** Within this factor of the truth counts as "correct" for Fermi estimates. */
export const FERMI_CORRECT_FACTOR = 2;

/** Order-of-magnitude score: 1 − |log10(guess / truth)|, floored at 0. */
export function logMarks(guess: number, truth: number, correctFactor = FERMI_CORRECT_FACTOR): Graded {
  if (!(guess > 0) || !(truth > 0)) return { outcome: "wrong", marks: 0 };
  const err = Math.abs(Math.log10(guess / truth));
  return {
    outcome: err <= Math.log10(correctFactor) + 1e-12 ? "correct" : "wrong",
    marks: Math.round(Math.max(0, 1 - err) * 1000) / 1000,
  };
}

/** A ranking scoring at least this much counts as "correct" in the stats. */
export const RANK_CORRECT_THRESHOLD = 0.75;

/**
 * Ranking: 1 − (sum of how far each response is from its keyed position) ÷ (largest possible sum).
 * `order` and `key` both list response indices, best first.
 */
export function rankMarks(order: number[], key: number[]): Graded {
  const n = key.length;
  if (order.length !== n || new Set(order).size !== n || order.some((i) => !(i >= 0 && i < n))) return { outcome: "wrong", marks: 0 };
  let dist = 0;
  for (let i = 0; i < n; i++) dist += Math.abs(order.indexOf(i) - key.indexOf(i));
  // Largest total displacement for n items is floor(n² / 2).
  const marks = Math.round((1 - dist / Math.floor((n * n) / 2)) * 1000) / 1000;
  return { outcome: marks >= RANK_CORRECT_THRESHOLD ? "correct" : "wrong", marks };
}
