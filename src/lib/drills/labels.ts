import type { AnswerType, DrillCategory, ScoringRule } from "./types";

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
  "interval-ratio": "Low ÷ high if your range holds the answer, else 0",
  "rank-distance": "Distance from key ranking",
  "market-width": "1 − width ÷ range if you capture the value, else 0",
  "log-distance": "1 − orders of magnitude off (min 0)",
};

export const ANSWER_LABEL: Record<AnswerType, string> = {
  mcq: "Multiple choice",
  "typed-number": "Type the number",
  "true-false-cannot-say": "True / False / Cannot say",
  range: "Low and high",
  rank: "Rank the options",
  "bid-ask": "Bid and ask",
};

export const CATEGORY_ORDER: DrillCategory[] = ["speed-numeracy", "markets-estimation", "reasoning", "cognitive-games"];
