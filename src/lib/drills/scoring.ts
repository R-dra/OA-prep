import type { ScoringRule } from "./types";

export type Outcome = "correct" | "wrong" | "skipped";

/** Marks for one answer. Wrong answers under negative marking cost a quarter mark. */
export function marksFor(rule: ScoringRule, outcome: Outcome): number {
  if (outcome === "correct") return 1;
  if (outcome === "skipped") return 0;
  switch (rule) {
    case "plus-minus":
      return -1;
    case "negative-marking":
      return -0.25;
    default:
      return 0;
  }
}

export function totalScore(rule: ScoringRule, outcomes: Outcome[]): number {
  return outcomes.reduce((s, o) => s + marksFor(rule, o), 0);
}

export const NEGATIVE_MARKING_PENALTY = 0.25;
