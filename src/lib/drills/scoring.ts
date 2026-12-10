import type { ScoringRule } from "./types";

export type Outcome = "correct" | "wrong" | "skipped";
export type Graded = { outcome: Outcome; marks: number };

export const NEGATIVE_MARKING_PENALTY = 0.25;

/** Rules that give partial credit per question (0–1) instead of right/wrong marks. */
export const PARTIAL_SCORING: readonly ScoringRule[] = ["interval-ratio", "market-width", "log-distance"];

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
export function logMarks(guess: number, truth: number): Graded {
  if (!(guess > 0) || !(truth > 0)) return { outcome: "wrong", marks: 0 };
  const err = Math.abs(Math.log10(guess / truth));
  return {
    outcome: err <= Math.log10(FERMI_CORRECT_FACTOR) + 1e-12 ? "correct" : "wrong",
    marks: Math.round(Math.max(0, 1 - err) * 1000) / 1000,
  };
}
