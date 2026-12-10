"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FLANKER_LIMIT_MS, flankerRow, flankerTrials } from "@/lib/games/logic";
import type { AnswerRecord } from "@/lib/storage/types";
import { answer, GameFrame, now, useKeys, useTimers, type GameProps } from "./shared";

type Phase = "ready" | "fixation" | "stimulus" | "over";
const FIXATION_MS = 500;
const KEYS = ["ArrowLeft", "ArrowRight", "f", "j", "Space", "Enter"];

export function ArrowFlanker({ seed, onFinish }: GameProps) {
  const trials = useMemo(() => flankerTrials(seed), [seed]);
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [flash, setFlash] = useState<"good" | "bad" | null>(null);
  const shownAt = useRef(0);
  const token = useRef(0);
  const later = useTimers();
  const correct = answers.filter((a) => a.outcome === "correct").length;

  const next = (n: number, all: AnswerRecord[]) => {
    if (n >= trials.length) {
      setPhase("over");
      later(() => onFinish({ answers: all, score: all.filter((a) => a.outcome === "correct").length }), 600);
      return;
    }
    setI(n);
    setPhase("fixation");
    const t = ++token.current;
    later(() => {
      if (token.current !== t) return;
      setPhase("stimulus");
      shownAt.current = performance.now();
      later(() => {
        if (token.current === t) respond(null, n, t);
      }, FLANKER_LIMIT_MS);
    }, FIXATION_MS);
  };

  // `respond` is called from a timer, so it reads the latest answers through a ref.
  const answersRef = useRef(answers);
  useEffect(() => {
    answersRef.current = answers;
  });

  const respond = (dir: "left" | "right" | null, n = i, t = token.current) => {
    if (token.current !== t) return;
    token.current++;
    const trial = trials[n];
    const ok = dir === trial.dir;
    const a = answer(
      n,
      `${trial.congruent ? "Congruent" : "Incongruent"} ${flankerRow(trial)}: ${dir ?? "no answer"}`,
      dir === null ? "skipped" : ok ? "correct" : "wrong",
      dir === null ? FLANKER_LIMIT_MS : now() - shownAt.current,
      ["attention"],
    );
    const all = [...answersRef.current, a];
    answersRef.current = all;
    setAnswers(all);
    setFlash(ok ? "good" : "bad");
    later(() => setFlash(null), 250);
    next(n + 1, all);
  };

  useKeys(phase !== "over", KEYS, (k) => {
    if (phase === "ready") {
      if (k === "Space" || k === "Enter") next(0, []);
      return;
    }
    if (phase !== "stimulus") return;
    if (k === "ArrowLeft" || k === "f") respond("left");
    if (k === "ArrowRight" || k === "j") respond("right");
  });

  return (
    <GameFrame
      title="Arrow Flanker"
      stat={`Trial ${Math.min(i + 1, trials.length)} of ${trials.length} · ${correct} correct`}
      onEnd={() => onFinish({ answers, score: correct })}
    >
      {phase === "ready" ? (
        <div className="max-w-md text-center">
          <p className="mb-4 text-sm text-muted">
            Five arrows appear. Answer which way the <strong className="text-fg">middle</strong> one points, ignoring the others. You have{" "}
            {FLANKER_LIMIT_MS / 1000} seconds per row. Use ← → or F and J.
          </p>
          <button type="button" onClick={() => next(0, [])} className="rounded-lg bg-accent px-6 py-3 font-medium text-on-accent">
            Start <kbd className="ml-1 text-xs opacity-80">Space</kbd>
          </button>
        </div>
      ) : (
        <>
          <div
            className={`num flex h-32 items-center justify-center text-6xl tracking-[0.2em] sm:text-7xl ${flash === "good" ? "text-good" : flash === "bad" ? "text-bad" : ""}`}
            aria-live="assertive"
            aria-label={phase === "stimulus" ? `Middle arrow, ${trials[i].congruent ? "same as" : "opposite to"} the others` : undefined}
          >
            {phase === "stimulus" ? flankerRow(trials[i]) : phase === "fixation" ? "+" : ""}
          </div>
          <div className="mt-6 flex gap-3">
            {(["left", "right"] as const).map((d) => (
              <button
                key={d}
                type="button"
                disabled={phase !== "stimulus"}
                onClick={() => respond(d)}
                className="min-h-14 w-28 rounded-lg border border-line bg-surface text-2xl disabled:opacity-50"
                aria-label={`Middle points ${d}`}
              >
                {d === "left" ? "←" : "→"}
              </button>
            ))}
          </div>
        </>
      )}
    </GameFrame>
  );
}
