/**
 * Pure state machine behind <DrillRunner>. Kept free of React so it can be
 * unit-tested and reused by every drill.
 */
import type { AnswerRecord, RunMode } from "../storage/types";
import { grade, questionAt } from "./run";
import { PARTIAL_SCORING, type Outcome } from "./scoring";
import type { ResolvedDrill } from "./types";

export type Feedback = { outcome: Outcome; response: string | null; autoAdvanceAt: number | null };

export type RunnerState = {
  drill: ResolvedDrill;
  seed: string;
  mode: RunMode;
  instantFeedback: boolean;
  startedAt: number;
  now: number;
  index: number;
  questionStartedAt: number;
  answers: AnswerRecord[];
  feedback: Feedback | null;
  status: "running" | "done";
  endedAt: number | null;
  /** Work in progress on the current question (arbitrage boards), saved if time runs out. */
  draft: string | null;
};

export type RunnerAction =
  | { type: "tick"; now: number }
  | { type: "answer"; response: string | null; now: number }
  | { type: "continue"; now: number }
  | { type: "end"; now: number }
  | { type: "draft"; response: string | null };

/** How long a correct answer's feedback stays up before moving on (ms). */
export const CORRECT_FEEDBACK_MS = 450;

export function initRunner(args: {
  drill: ResolvedDrill;
  seed: string;
  mode: RunMode;
  instantFeedback: boolean;
  startedAt: number;
}): RunnerState {
  return {
    ...args,
    // Ranked mode always holds feedback until the end.
    instantFeedback: args.mode === "practice" && args.instantFeedback,
    now: args.startedAt,
    index: 0,
    questionStartedAt: args.startedAt,
    answers: [],
    feedback: null,
    status: "running",
    endedAt: null,
    draft: null,
  };
}

export function totalMs(s: RunnerState) {
  return s.drill.timing.seconds * 1000;
}

/** Time left on whichever clock is running (whole run or current question). */
export function remainingMs(s: RunnerState): number {
  const t = s.status === "done" ? (s.endedAt ?? s.now) : s.now;
  const from = s.drill.timing.mode === "total" ? s.startedAt : s.questionStartedAt;
  return Math.max(0, totalMs(s) - (t - from));
}

function finish(s: RunnerState, now: number): RunnerState {
  // A board in progress when the clock runs out still counts what was found on it.
  if (s.draft !== null && !s.feedback) {
    const q = questionAt(s.drill, s.seed, s.index);
    const { outcome, marks } = grade(q, s.drill, s.draft);
    const answer: AnswerRecord = { index: s.index, response: s.draft, outcome, marks, timeMs: Math.round(now - s.questionStartedAt), skills: q.skills };
    s = { ...s, answers: [...s.answers, answer] };
  }
  return { ...s, now, status: "done", endedAt: now, feedback: null, draft: null };
}

function advance(s: RunnerState, now: number): RunnerState {
  const next = s.index + 1;
  if (typeof s.drill.questionCount === "number" && next >= s.drill.questionCount) return finish(s, now);
  return { ...s, now, index: next, questionStartedAt: now, feedback: null, draft: null };
}

function record(s: RunnerState, response: string | null, now: number): RunnerState {
  const q = questionAt(s.drill, s.seed, s.index);
  const { outcome, marks } = grade(q, s.drill, response);
  const answer: AnswerRecord = {
    index: s.index,
    response,
    outcome,
    marks,
    timeMs: Math.round(now - s.questionStartedAt),
    skills: q.skills,
  };
  const withAnswer = { ...s, now, answers: [...s.answers, answer], draft: null };
  if (!s.instantFeedback) return advance(withAnswer, now);
  return {
    ...withAnswer,
    feedback: { outcome, response, autoAdvanceAt: outcome === "correct" && !PARTIAL_SCORING.includes(s.drill.scoring) ? now + CORRECT_FEEDBACK_MS : null },
  };
}

export function runnerReducer(s: RunnerState, a: RunnerAction): RunnerState {
  if (s.status === "done") return s;
  switch (a.type) {
    case "end":
      return finish(s, a.now);
    case "tick": {
      const ticked = { ...s, now: a.now };
      if (s.drill.timing.mode === "total" && a.now - s.startedAt >= totalMs(s)) return finish(ticked, a.now);
      if (s.feedback) {
        return s.feedback.autoAdvanceAt !== null && a.now >= s.feedback.autoAdvanceAt ? advance(ticked, a.now) : ticked;
      }
      // Per-question clock ran out: record as unanswered and move on.
      if (s.drill.timing.mode === "per-question" && a.now - s.questionStartedAt >= totalMs(s)) {
        return record(ticked, null, a.now);
      }
      return ticked;
    }
    case "answer":
      if (s.feedback) return s;
      return record(s, a.response, a.now);
    case "draft":
      return s.feedback ? s : { ...s, draft: a.response };
    case "continue":
      return s.feedback ? advance(s, a.now) : s;
  }
}
