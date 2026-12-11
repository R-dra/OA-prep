import { parseTyped, fmt } from "../format";
import { questionRng } from "../rng";
import type { AnswerRecord, RunRecord } from "../storage/types";
import { intervalMarks, logMarks, marketMarks, marksFor, PARTIAL_SCORING, rankMarks, type Graded, type Outcome } from "./scoring";
import type { AnswerType, Question, ResolvedDrill } from "./types";
import { SITE_NAME } from "../site";
import { decodeBoardResponse, scoreBoard, type BoardMeta } from "./generators/orderbooks";

export function questionAt(drill: ResolvedDrill, seed: string, index: number): Question {
  return drill.config.generator(questionRng(seed, index), drill.difficulty, { variant: drill.variant, seed, index });
}

/** Separator for two-box answers (range, bid-ask) stored as one string. */
export const PAIR_SEP = "|";

export function parsePair(response: string): [number, number] | null {
  const [a, b] = response.split(PAIR_SEP);
  const x = parseTyped(a ?? "");
  const y = parseTyped(b ?? "");
  return x === null || y === null ? null : [x, y];
}

/** Grades a response. `null` means skipped or timed out. */
export function grade(q: Question, drill: Pick<ResolvedDrill, "answerType" | "scoring">, response: string | null): Graded {
  const simple = (outcome: Outcome): Graded => ({ outcome, marks: marksFor(drill.scoring, outcome) });
  if (response === null || response === "") return simple("skipped");
  switch (drill.answerType) {
    case "mcq":
    case "true-false-cannot-say":
      return simple(Number(response) === q.correctIndex ? "correct" : "wrong");
    case "typed-number": {
      const v = parseTyped(response);
      if (v === null || q.answerValue === undefined) return simple("wrong");
      if (drill.scoring === "log-distance") return logMarks(v, q.answerValue, q.logFactor);
      return simple(Math.abs(v - q.answerValue) <= (q.tolerance ?? 1e-9) ? "correct" : "wrong");
    }
    case "range": {
      const pair = parsePair(response);
      if (!pair || q.answerValue === undefined) return simple("wrong");
      return intervalMarks(pair[0], pair[1], q.answerValue);
    }
    case "bid-ask": {
      const pair = parsePair(response);
      if (!pair || q.answerValue === undefined) return simple("wrong");
      return marketMarks(pair[0], pair[1], q.answerValue, q.scoreScale ?? 1);
    }
    case "rank": {
      if (!q.rankKey) return simple("wrong");
      return rankMarks(response.split(",").map(Number), q.rankKey);
    }
    case "arb-board": {
      const r = decodeBoardResponse(response);
      const m = q.meta as BoardMeta | undefined;
      if (!r || !m) return simple("wrong");
      const s = scoreBoard(m, r);
      return { outcome: s.outcome, marks: s.marks };
    }
    default:
      throw new Error(`grade: answer type ${drill.answerType} not supported yet`);
  }
}

/** What the user answered, in words, for the review list. */
export function describeResponse(q: Question, answerType: AnswerType, response: string | null): string {
  if (response === null || response === "") return "—";
  if (answerType === "mcq" || answerType === "true-false-cannot-say") return q.options?.[Number(response)] ?? "—";
  if (answerType === "range" || answerType === "bid-ask") {
    const pair = parsePair(response);
    if (!pair) return response;
    return answerType === "bid-ask" ? `${fmt(pair[0])} @ ${fmt(pair[1])}` : `${fmt(pair[0])} – ${fmt(pair[1])}`;
  }
  if (answerType === "arb-board") {
    const r = decodeBoardResponse(response);
    const m = q.meta as BoardMeta | undefined;
    if (!r || !m) return response;
    const s = scoreBoard(m, r);
    return `${s.valid} found${s.wrong ? `, ${s.wrong} wrong` : ""}`;
  }
  if (answerType === "rank") return response.split(",").map((i) => "ABCD"[Number(i)] ?? "?").join(" > ");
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
  // Arbitrage boards score per find, not 0–1, so their squares just show the outcome.
  const partial = PARTIAL_SCORING.includes(run.scoring) && run.scoring !== "arb-found";
  const cells = run.answers.map((a) => {
    if (!partial || a.outcome !== "correct") return EMOJI[a.outcome];
    const m = a.marks ?? 1;
    return m >= 0.66 ? "🟩" : m >= 0.33 ? "🟨" : "🟧";
  });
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
