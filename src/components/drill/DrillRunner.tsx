"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { questionAt, describeResponse, PAIR_SEP } from "@/lib/drills/run";
import { parseTyped } from "@/lib/format";
import { PARTIAL_SCORING } from "@/lib/drills/scoring";
import { initRunner, remainingMs, runnerReducer, totalMs, type RunnerState } from "@/lib/drills/runnerState";
import type { ResolvedDrill, Question } from "@/lib/drills/types";
import type { RunMode } from "@/lib/storage/types";
import { QuestionView } from "./QuestionView";
import { FigureView, describeFigure } from "./FigureView";
import { parseFigure } from "@/lib/drills/generators/figureSeries";
import { Timer } from "./Timer";
import { ArbBoard } from "./ArbBoard";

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
  const isMcq = drill.answerType === "mcq" || drill.answerType === "true-false-cannot-say";
  const isPair = drill.answerType === "range" || drill.answerType === "bid-ask";
  const running = state.status === "running";
  const isBoard = drill.answerType === "arb-board";
  const onDraft = useCallback((response: string) => dispatch({ type: "draft", response }), []);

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
        // True / False / Cannot say also answer to T, F and C.
        const tfc = drill.answerType === "true-false-cannot-say" ? "TFC".indexOf(k) : -1;
        const byLetter = LETTERS.indexOf(k);
        const pick = byNumber >= 0 ? byNumber : tfc >= 0 ? tfc : byLetter;
        if (pick >= 0 && pick < (question.options?.length ?? 0)) {
          e.preventDefault();
          dispatch({ type: "answer", response: String(pick), now });
          return;
        }
      }
      if (!isBoard && (e.key === "s" || e.key === "S")) {
        e.preventDefault();
        dispatch({ type: "answer", response: null, now });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, state.feedback, isMcq, isBoard, question, drill.answerType]);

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
            {" · "}
            {isBoard ? "Board " : "Q"}
            {state.index + 1}
            {typeof count === "number" ? ` / ${count}` : ""}
            {state.instantFeedback && ` · ${correctSoFar} correct`}
          </div>
        </div>
        <Timer remainingMs={remainingMs(state)} totalMs={totalMs(state)} label={timerLabel} />
      </div>

      <section aria-label={`Question ${state.index + 1}`} className="flex flex-1 flex-col justify-center py-6">
        {!(isBoard && !state.feedback) && (
          <div className="mb-6 min-h-24">
            <QuestionView question={question} />
          </div>
        )}

        {state.feedback ? (
          <FeedbackPanel
            question={question}
            drill={drill}
            outcome={state.feedback.outcome}
            marks={state.answers.at(-1)?.marks}
            response={state.feedback.response}
            onContinue={() => dispatch({ type: "continue", now: performance.now() })}
          />
        ) : isBoard && question.display.kind === "board" ? (
          <ArbBoard
            key={state.index}
            cards={question.display.cards}
            planted={(question.meta as { planted: number[] }).planted}
            onDraft={onDraft}
            onDone={(v) => dispatch({ type: "answer", response: v, now: performance.now() })}
          />
        ) : isMcq ? (
          <McqOptions
            options={question.options ?? []}
            figures={question.display.kind === "figures"}
            long={question.display.kind === "premises"}
            tfc={drill.answerType === "true-false-cannot-say"}
            onPick={(i) => dispatch({ type: "answer", response: String(i), now: performance.now() })}
          />
        ) : drill.answerType === "rank" && question.display.kind === "scenario" ? (
          <RankAnswer
            key={state.index}
            responses={question.display.responses}
            onSubmit={(v) => dispatch({ type: "answer", response: v, now: performance.now() })}
          />
        ) : isPair ? (
          <PairAnswer
            key={state.index}
            labels={question.inputLabels ?? ["Low", "High"]}
            onSubmit={(v) => dispatch({ type: "answer", response: v, now: performance.now() })}
            onSkip={() => dispatch({ type: "answer", response: null, now: performance.now() })}
          />
        ) : (
          <TypedAnswer
            key={state.index}
            unit={question.unit}
            allowSuffix={drill.scoring === "log-distance"}
            onSubmit={(v) => dispatch({ type: "answer", response: v, now: performance.now() })}
            onSkip={() => dispatch({ type: "answer", response: null, now: performance.now() })}
          />
        )}
      </section>

      <div className="flex items-center justify-between border-t border-line pt-3 text-sm">
        {isBoard ? (
          <span />
        ) : (
          <button
            type="button"
            disabled={!!state.feedback}
            onClick={() => dispatch({ type: "answer", response: null, now: performance.now() })}
            className="rounded-md px-3 py-2 text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-40"
          >
            Skip <kbd className="ml-1 text-xs">S</kbd>
          </button>
        )}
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

function McqOptions({
  options,
  onPick,
  tfc,
  figures,
  long,
}: {
  options: string[];
  onPick: (i: number) => void;
  tfc?: boolean;
  figures?: boolean;
  long?: boolean;
}) {
  const cols = long ? "" : options.length === 3 ? "sm:grid-cols-3" : options.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-5";
  return (
    <div role="group" aria-label="Answer options" className={`grid gap-2 ${figures ? "grid-cols-3 sm:grid-cols-5" : cols}`}>
      {options.map((o, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onPick(i)}
          aria-label={figures ? `Option ${LETTERS[i]}: ${describeFigure(parseFigure(o))}` : undefined}
          className={`flex min-h-14 items-center gap-3 rounded-lg border border-line bg-surface px-4 text-left hover:border-accent ${
            long ? "py-2" : "sm:flex-col sm:justify-center sm:gap-1 sm:px-2 sm:text-center"
          } ${figures ? "flex-col justify-center gap-1 px-1 py-2" : ""}`}
        >
          <kbd className="num text-xs text-muted">{tfc ? `${i + 1} · ${"TFC"[i]}` : LETTERS[i]}</kbd>
          {figures ? (
            <FigureView figure={parseFigure(o)} size={72} label="" />
          ) : (
            <span className={`${long ? "text-base" : "text-lg font-medium"} ${tfc || long ? "" : "num"}`}>{o}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Rank responses: press 1–4 (or A–D, or click) in order from most to least effective. Backspace undoes. */
function RankAnswer({ responses, onSubmit }: { responses: string[]; onSubmit: (order: string) => void }) {
  const [order, setOrder] = useState<number[]>([]);
  const done = order.length === responses.length;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toUpperCase();
      const i = "1234".indexOf(k) >= 0 ? "1234".indexOf(k) : "ABCD".indexOf(k);
      if (i >= 0 && i < responses.length) {
        e.preventDefault();
        setOrder((o) => (o.includes(i) ? o : [...o, i]));
      } else if (e.key === "Backspace") {
        e.preventDefault();
        setOrder((o) => o.slice(0, -1));
      } else if (e.key === "Enter" && done) {
        e.preventDefault();
        onSubmit(order.join(","));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [responses.length, done, order, onSubmit]);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Pick responses from most to least effective. Backspace undoes.</p>
      <ol className="space-y-2">
        {responses.map((r, i) => {
          const pos = order.indexOf(i);
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => setOrder((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]))}
                aria-pressed={pos >= 0}
                className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left ${pos >= 0 ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-accent"}`}
              >
                <kbd className="num mt-0.5 text-xs text-muted">{"ABCD"[i]}</kbd>
                <span className="flex-1">{r}</span>
                <span className="num w-6 text-right font-semibold text-accent" aria-label={pos >= 0 ? `ranked ${pos + 1}` : "not ranked"}>
                  {pos >= 0 ? pos + 1 : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!done}
          onClick={() => onSubmit(order.join(","))}
          className="min-h-12 rounded-lg bg-accent px-5 font-medium text-on-accent hover:bg-accent-strong disabled:opacity-40"
        >
          Submit ranking <kbd className="ml-1 text-xs opacity-80">Enter</kbd>
        </button>
        <button type="button" onClick={() => setOrder([])} className="rounded-lg px-4 text-sm text-muted hover:text-fg">
          Clear
        </button>
      </div>
    </div>
  );
}

/** Two boxes (low/high or bid/ask). Tab moves between them, Enter submits. */
function PairAnswer({ labels, onSubmit, onSkip }: { labels: [string, string]; onSubmit: (v: string) => void; onSkip: () => void }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [error, setError] = useState("");
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => first.current?.focus(), []);
  const clean = (v: string) => v.replace(/[^0-9.,\-kmbnte]/gi, "");
  const keys = (e: React.KeyboardEvent) => {
    if (e.key === "s" || e.key === "S") {
      e.preventDefault();
      onSkip();
    }
  };
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        const x = parseTyped(a);
        const y = parseTyped(b);
        if (x === null || y === null) return setError(`Enter both ${labels[0].toLowerCase()} and ${labels[1].toLowerCase()}.`);
        if (y < x) return setError(`${labels[1]} must be at least ${labels[0].toLowerCase()}.`);
        onSubmit(`${a.trim()}${PAIR_SEP}${b.trim()}`);
      }}
    >
      <div className="flex flex-wrap items-end gap-2">
        {[
          [labels[0], a, setA, first] as const,
          [labels[1], b, setB, null] as const,
        ].map(([label, value, set, ref]) => (
          <label key={label} className="flex min-w-32 flex-1 flex-col text-xs text-muted">
            {label}
            <input
              ref={ref}
              value={value}
              onChange={(e) => {
                setError("");
                set(clean(e.target.value));
              }}
              onKeyDown={keys}
              inputMode="decimal"
              autoComplete="off"
              className="num mt-1 min-h-14 w-full rounded-lg border border-line bg-surface px-4 text-2xl text-fg outline-none focus:border-accent"
            />
          </label>
        ))}
        <button type="submit" className="min-h-14 rounded-lg bg-accent px-5 font-medium text-on-accent hover:bg-accent-strong">
          Enter
        </button>
      </div>
      <p className="min-h-5 text-sm text-bad" role="alert">
        {error}
      </p>
    </form>
  );
}

function TypedAnswer({
  onSubmit,
  onSkip,
  unit,
  allowSuffix,
}: {
  onSubmit: (v: string) => void;
  onSkip: () => void;
  unit?: string;
  allowSuffix?: boolean;
}) {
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
        onChange={(e) => setValue(e.target.value.replace(allowSuffix ? /[^0-9.,\-kmbnte]/gi : /[^0-9.,\-]/g, ""))}
        onKeyDown={(e) => {
          if (e.key === "s" || e.key === "S") {
            e.preventDefault();
            onSkip();
          }
        }}
        inputMode="decimal"
        autoComplete="off"
        enterKeyHint="go"
        placeholder={allowSuffix ? "e.g. 4500 or 4.5k" : undefined}
        className="num min-h-14 w-full rounded-lg border border-line bg-surface px-4 text-2xl outline-none placeholder:text-base placeholder:text-muted focus:border-accent"
      />
      {unit && <span className="self-center text-sm text-muted">{unit}</span>}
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
  marks,
  response,
  onContinue,
}: {
  question: Question;
  drill: ResolvedDrill;
  marks?: number;
  outcome: string;
  response: string | null;
  onContinue: () => void;
}) {
  const partial = PARTIAL_SCORING.includes(drill.scoring);
  // Partial-credit drills always pause, so you can see how your range or quote scored.
  const ok = outcome === "correct" && !partial;
  const board = drill.answerType === "arb-board";
  const good = ok || (board && outcome === "correct");
  return (
    <div role="status" className={`rounded-lg border p-4 ${good ? "border-good bg-good-soft" : "border-bad bg-bad-soft"}`}>
      <p className={`font-medium ${good ? "text-good" : "text-bad"}`}>
        {ok
          ? "Correct"
          : board
            ? `${outcome === "correct" ? "All found" : "Board done"}: ${describeResponse(question, drill.answerType, response)} · ${marks ?? 0} marks`
            : outcome === "skipped"
            ? "Skipped"
            : partial
              ? `${outcome === "correct" ? "Captured" : "Missed"}: ${describeResponse(question, drill.answerType, response)} scores ${marks ?? 0}`
              : `Not quite: you answered ${describeResponse(question, drill.answerType, response)}`}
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
