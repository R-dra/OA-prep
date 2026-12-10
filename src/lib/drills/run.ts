import { parseTyped, fmt } from "../format";
import { questionRng } from "../rng";
import type { AnswerRecord, RunRecord } from "../storage/types";
import type { Outcome } from "./scoring";
import type { AnswerType, Question, ResolvedDrill } from "./types";
import { SITE_NAME } from "../site";

export function questionAt(drill: ResolvedDrill, seed: string, index: number): Question {
  return drill.config.generator(questionRng(seed, index), drill.difficulty);
}

/** Grades a response. `null` means skipped or timed out. */
export function grade(q: Question, answerType: AnswerType, response: string | null): Outcome {
  if (response === null || response === "") return "skipped";
  if (answerType === "mcq") return Number(response) === q.correctIndex ? "correct" : "wrong";
  if (answerType === "typed-number") {
    const v = parseTyped(response);
    if (v === null || q.answerValue === undefined) return "wrong";
    return Math.abs(v - q.answerValue) <= (q.tolerance ?? 1e-9) ? "correct" : "wrong";
  }
  throw new Error(`grade: answer type ${answerType} not supported yet`);
}

/** What the user answered, in words, for the review list. */
export function describeResponse(q: Question, answerType: AnswerType, response: string | null): string {
  if (response === null || response === "") return "—";
  if (answerType === "mcq") return q.options?.[Number(response)] ?? "—";
  return response;
}

export type RunStats = {
  answered: number;
  correct: number;
  wrong: number;
  skipped: number;
  accuracy: number; // 0–1 over answered (non-skipped) questions
  avgTimeMs: number;
};

export function runStats(answers: AnswerRecord[]): RunStats {
  const correct = answers.filter((a) => a.outcome === "correct").length;
  const wrong = answers.filter((a) => a.outcome === "wrong").length;
  const skipped = answers.length - correct - wrong;
  const attempted = correct + wrong;
  return {
    answered: answers.length,
    correct,
    wrong,
    skipped,
    accuracy: attempted ? correct / attempted : 0,
    avgTimeMs: answers.length ? answers.reduce((s, a) => s + a.timeMs, 0) / answers.length : 0,
  };
}

const EMOJI: Record<Outcome | "unanswered", string> = {
  correct: "🟩",
  wrong: "🟥",
  skipped: "⬜",
  unanswered: "⬛",
};

/** Wordle-style results grid, 10 squares per row. */
export function shareText(run: RunRecord, drillTitle: string, totalQuestions?: number): string {
  const s = runStats(run.answers);
  const cells = run.answers.map((a) => EMOJI[a.outcome]);
  if (totalQuestions) while (cells.length < totalQuestions) cells.push(EMOJI.unanswered);
  const rows: string[] = [];
  for (let i = 0; i < cells.length; i += 10) rows.push(cells.slice(i, i + 10).join(""));
  const bits = [
    `Score ${fmt(run.score, 2)}`,
    `${Math.round(s.accuracy * 100)}%`,
    `${(s.avgTimeMs / 1000).toFixed(1)}s/q`,
  ];
  if (run.points) bits.push(`${run.points.points} pts${run.points.estimated ? " (est.)" : ""}`);
  return [`${SITE_NAME} · ${drillTitle} · ${run.formatLabel}${run.mode === "ranked" ? " · Ranked" : ""}`, bits.join(" · "), ...rows].join("\n");
}
