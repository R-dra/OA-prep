import { questionRng } from "../rng";
import type { Difficulty, Generator, Question } from "../drills/types";

export const SAMPLES_PER_DIFFICULTY = 400;

export function sample(gen: Generator, difficulty: Difficulty, n = SAMPLES_PER_DIFFICULTY): Question[] {
  return Array.from({ length: n }, (_, i) => gen(questionRng(`test-${difficulty}`, i), difficulty));
}

/** Shared MCQ checks: 5 distinct options, the flagged one matches answerText. */
export function checkMcqShape(q: Question) {
  if (!q.options || q.correctIndex === undefined) throw new Error("missing options");
  if (q.options.length !== 5) throw new Error(`expected 5 options, got ${q.options.length}`);
  if (new Set(q.options).size !== q.options.length) throw new Error(`duplicate options: ${q.options.join(" | ")}`);
  if (q.options[q.correctIndex] !== q.answerText) throw new Error("correctIndex does not point at answerText");
}
