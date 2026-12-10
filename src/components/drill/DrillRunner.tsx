"use client";

import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { questionAt, describeResponse } from "@/lib/drills/run";
import { initRunner, remainingMs, runnerReducer, totalMs, type RunnerState } from "@/lib/drills/runnerState";
import type { ResolvedDrill, Question } from "@/lib/drills/types";
import type { RunMode } from "@/lib/storage/types";
import { QuestionView } from "./QuestionView";
import { Timer } from "./Timer";

const LETTERS = ["A", "B", "C", "D", "E"];
const TICK_MS = 100;

export type FinishedRun = Pick<RunnerState, "answers" | "startedAt" | "endedAt">;

type Props = {
  drill: ResolvedDrill;
  seed: string;
  mode: RunMode;
  instantFeedback: boolean;
  startedAt: number;
  onFinish: (run: FinishedRun) => void;
};

export function DrillRunner({ drill, seed, mode, instantFeedback, startedAt, onFinish }: Props) {
  const [state, dispatch] = useReducer(runnerReducer, { drill, seed, mode, instantFeedback, startedAt }, initRunner);
  const question = useMemo(() => questionAt(drill, seed, state.index), [drill, seed, state.index]);
  const isMcq = drill.answerType === "mcq";
  const running = state.status === "running";

  // Clock.
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => dispatch({ type: "tick", now: performance.now() }), TICK_MS);
    return () => clearInterval(id);
  }, [running]);

  // Hand the finished run to the parent once.
  useEffect(() => {
    if (state.status === "done") onFinish({ answers: state.answers, startedAt: state.startedAt, endedAt: state.endedAt });
  }, [state.status, state.answers, state.startedAt, state.endedAt, onFinish]);

  // Keyboard: 1–5 / A–E pick an option, S skips, Enter continues after feedback.
  useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const now = performance.now();
      const inInput = e.target instanceof HTMLInputElement;
      if (state.feedback) {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          dispatch({ type: "continue", now });
        }
        return;
      }
      if (inInput) return; // the typed-answer box handles its own keys
      if (isMcq) {
        const k = e.key.toUpperCase();
        const byNumber = "12345".indexOf(k);
        const byLetter = LETTERS.indexOf(k);
        const pick = byNumber >= 0 ? byNumber : byLetter;
        if (pick >= 0 && pick < (question.options?.length ?? 0)) {
          e.preventDefault();
          dispatch({ type: "answer", response: String(pick), now });
          return;
        }
      }
      if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        dispatch({ type: "answer", response: null, now });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, state.feedback, isMcq, question]);

  const count = drill.questionCount;
  const timerLabel = drill.timing.mode === "total" ? "Time remaining" : "Time remaining for this question";
  const correctSoFar = state.answers.filter((a) => a.outcome === "correct").length;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-4 sm:py-6">
      <div className="flex items-start justify-between gap-4 border-b border-line pb-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">
            {drill.config.title} <span className="text-muted">· {drill.formatLabel}</span>
          </div>
          <div className="num mt-0.5 text-xs text-muted">
            <span className={mode === "ranked" ? "text-accent" : ""}>{mode === "ranked" ? "Ranked" : "Practice"}</span>
            {" · "}Q{state.index + 1}
            {typeof count === "number" ? ` / ${count}` : ""}
            {state.instantFeedback && ` · ${correctSoFar} correct`}
          </div>
        </div>
        <Timer remainingMs={remainingMs(state)} totalMs={totalMs(state)} label={timerLabel} />
      </div>

      <section aria-label={`Question ${state.index + 1}`} className="flex flex-1 flex-col justify-center py-8">
        <div className="mb-8 min-h-24">
          <QuestionView question={question} />
        </div>

        {state.feedback ? (
          <FeedbackPanel
            question={question}
            drill={drill}
            outcome={state.feedback.outcome}
            response={state.feedback.response}
            onContinue={() => dispatch({ type: "continue", now: performance.now() })}
          />
        ) : isMcq ? (
          <McqOptions
            options={question.options ?? []}
            onPick={(i) => dispatch({ type: "answer", response: String(i), now: performance.now() })}
          />
        ) : (
          <TypedAnswer
            key={state.index}
            onSubmit={(v) => dispatch({ type: "answer", response: v, now: performance.now() })}
            onSkip={() => dispatch({ type: "answer", response: null, now: performance.now() })}
          />
        )}
      </section>

      <div className="flex items-center justify-between border-t border-line pt-3 text-sm">
        <button
          type="button"
          disabled={!!state.feedback}
          onClick={() => dispatch({ type: "answer", response: null, now: performance.now() })}
          className="rounded-md px-3 py-2 text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-40"
        >
          Skip <kbd className="ml-1 text-xs">S</kbd>
        </button>
        <button
          type="button"
          onClick={() => dispatch({ type: "end", now: performance.now() })}
          className="rounded-md px-3 py-2 text-muted hover:bg-surface-2 hover:text-fg"
        >
          End run
        </button>
      </div>
    </div>
  );
}

function McqOptions({ options, onPick }: { options: string[]; onPick: (i: number) => void }) {
  return (
    <div role="group" aria-label="Answer options" className="grid gap-2 sm:grid-cols-5">
      {options.map((o, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onPick(i)}
          className="flex min-h-14 items-center gap-3 rounded-lg border border-line bg-surface px-4 text-left hover:border-accent sm:flex-col sm:justify-center sm:gap-1 sm:px-2 sm:text-center"
        >
          <kbd className="num text-xs text-muted">{LETTERS[i]}</kbd>
          <span className="num text-lg font-medium">{o}</span>
        </button>
      ))}
    </div>
  );
}

function TypedAnswer({ onSubmit, onSkip }: { onSubmit: (v: string) => void; onSkip: () => void }) {
  const [value, setValue] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim()) onSubmit(value.trim());
      }}
    >
      <label htmlFor="answer" className="sr-only">
        Your answer
      </label>
      <input
        id="answer"
        ref={ref}
        value={value}
        onChange={(e) => setValue(e.target.value.replace(/[^0-9.,\-]/g, ""))}
        onKeyDown={(e) => {
          if (e.key === "s" || e.key === "S") {
            e.preventDefault();
            onSkip();
          }
        }}
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="go"
        className="num min-h-14 w-full rounded-lg border border-line bg-surface px-4 text-2xl outline-none focus:border-accent"
      />
      <button type="submit" className="min-h-14 rounded-lg bg-accent px-5 font-medium text-on-accent hover:bg-accent-strong">
        Enter
      </button>
    </form>
  );
}

function FeedbackPanel({
  question,
  drill,
  outcome,
  response,
  onContinue,
}: {
  question: Question;
  drill: ResolvedDrill;
  outcome: string;
  response: string | null;
  onContinue: () => void;
}) {
  const ok = outcome === "correct";
  return (
    <div role="status" className={`rounded-lg border p-4 ${ok ? "border-good bg-good-soft" : "border-bad bg-bad-soft"}`}>
      <p className={`font-medium ${ok ? "text-good" : "text-bad"}`}>
        {ok ? "Correct" : outcome === "skipped" ? "Skipped" : `Not quite: you answered ${describeResponse(question, drill.answerType, response)}`}
      </p>
      {!ok && (
        <>
          <p className="num mt-1">Answer: {question.answerText}</p>
          <p className="mt-2 text-sm text-muted">{question.solution}</p>
          <button
            type="button"
            autoFocus
            onClick={onContinue}
            className="mt-3 rounded-md bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:bg-accent-strong"
          >
            Continue <kbd className="ml-1 text-xs opacity-80">Enter</kbd>
          </button>
        </>
      )}
    </div>
  );
}
