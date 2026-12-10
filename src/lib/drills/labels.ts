import type { DrillCategory, ScoringRule } from "./types";

export const CATEGORY_LABEL: Record<DrillCategory, string> = {
  "speed-numeracy": "Speed & numeracy",
  "markets-estimation": "Markets & estimation",
  reasoning: "Reasoning",
  "cognitive-games": "Cognitive games",
};

export const SCORING_LABEL: Record<ScoringRule, string> = {
  "plus-one": "+1 per correct answer",
  "plus-minus": "+1 correct, −1 wrong, 0 skipped",
  "negative-marking": "+1 correct, −0.25 wrong, 0 skipped",
  "interval-ratio": "Interval score",
  "rank-distance": "Distance from key ranking",
};
