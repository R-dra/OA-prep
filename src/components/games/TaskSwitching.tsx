"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SWITCH_SECONDS, switchAnswer, switchTrials, switchScore } from "@/lib/games/logic";
import type { AnswerRecord } from "@/lib/storage/types";
import { answer, GameFrame, useKeys, useTimers, type GameProps } from "./shared";

type Phase = "ready" | "play" | "over";
const KEYS = ["ArrowLeft", "ArrowRight", "f", "j", "Space", "Enter"];

export function TaskSwitching({ seed, onFinish }: GameProps) {
  const trials = useMemo(() => switchTrials(seed), [seed]);
  const [i, setI] = useState(0);
  const [phase, setPhase] = useState<Phase>("ready");
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [left, setLeft] = useState(SWITCH_SECONDS);
  const [flash, setFlash] = useState<"good" | "bad" | null>(null);
  const shownAt = useRef(0);
  const answersRef = useRef(answers);
  const later = useTimers();
  const t = trials[i % trials.length];
  const score = switchScore(answers);

  useEffect(() => {
    answersRef.current = answers;
  });

  useEffect(() => {
    if (phase !== "play") return;
    const end = performance.now() + SWITCH_SECONDS * 1000;
    const id = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((end - performance.now()) / 1000));
      setLeft(s);
      if (s === 0) {
        window.clearInterval(id);
        setPhase("over");
        const all = answersRef.current;
        later(() => onFinish({ answers: all, score: switchScore(all) }), 600);
      }
    }, 200);
    return () => window.clearInterval(id);
    // `later` and `onFinish` are stable for the life of the game.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const start = () => {
    setPhase("play");
    shownAt.current = performance.now();
  };

  const respond = (yes: boolean) => {
    if (phase !== "play") return;
    const ok = yes === switchAnswer(t);
    const switched = i > 0 && trials[(i - 1) % trials.length].task !== t.task;
    const a = answer(
      i,
      `${t.task === "number" ? `Is ${t.digit} even?` : `Is ${t.letter} a vowel?`} ${yes ? "yes" : "no"}${switched ? " (switch)" : ""}`,
      ok ? "correct" : "wrong",
      performance.now() - shownAt.current,
      ["attention"],
    );
    setAnswers((all) => [...all, a]);
    setFlash(ok ? "good" : "bad");
    later(() => setFlash(null), 200);
    setI((n) => n + 1);
    shownAt.current = performance.now();
  };

  useKeys(phase !== "over", KEYS, (k) => {
    if (phase === "ready") {
      if (k === "Space" || k === "Enter") start();
      return;
    }
    if (k === "ArrowLeft" || k === "f") respond(false);
    if (k === "ArrowRight" || k === "j") respond(true);
  });

  const panel = (task: "number" | "letter") => (
    <div
      className={`flex h-28 w-64 flex-col items-center justify-center rounded-lg border ${
        phase === "play" && t.task === task ? (flash === "bad" ? "border-bad" : flash === "good" ? "border-good" : "border-accent") : "border-line"
      }`}
    >
      <div className="text-xs text-muted">{task === "number" ? "Top: is the number even?" : "Bottom: is the letter a vowel?"}</div>
      <div className="num mt-1 text-4xl font-semibold" aria-live="polite">
        {phase === "play" && t.task === task ? `${t.digit}${t.letter}` : ""}
      </div>
    </div>
  );

  return (
    <GameFrame title="Task Switching" stat={`${left}s · score ${score}`} onEnd={() => onFinish({ answers, score })}>
      {phase === "ready" && (
        <div className="mb-6 max-w-md text-center text-sm text-muted">
          A number and a letter appear in one of two boxes. In the top box, answer whether the number is even. In the bottom box, answer whether the letter is a
          vowel. You have {SWITCH_SECONDS} seconds. Score is correct minus wrong. Use ← for no and → for yes, or F and J.
        </div>
      )}
      <div className="flex flex-col gap-3">
        {panel("number")}
        {panel("letter")}
      </div>
      {phase === "ready" ? (
        <button type="button" onClick={start} className="mt-6 rounded-lg bg-accent px-6 py-3 font-medium text-on-accent">
          Start <kbd className="ml-1 text-xs opacity-80">Space</kbd>
        </button>
      ) : (
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            disabled={phase !== "play"}
            onClick={() => respond(false)}
            className="min-h-14 w-28 rounded-lg border border-line bg-surface disabled:opacity-50"
          >
            ← No
          </button>
          <button
            type="button"
            disabled={phase !== "play"}
            onClick={() => respond(true)}
            className="min-h-14 w-28 rounded-lg border border-line bg-surface disabled:opacity-50"
          >
            Yes →
          </button>
        </div>
      )}
    </GameFrame>
  );
}
