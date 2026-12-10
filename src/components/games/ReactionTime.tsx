"use client";

import { useMemo, useRef, useState } from "react";
import { MIN_HUMAN_RT_MS, REACTION_TRIALS, reactionDelays, reactionScore } from "@/lib/games/logic";
import type { AnswerRecord } from "@/lib/storage/types";
import { answer, GameFrame, useKeys, useTimers, type GameProps } from "./shared";

type Phase = "ready" | "waiting" | "go" | "result" | "early";
const KEYS = ["Space", "Enter"];

export function ReactionTime({ seed, onFinish }: GameProps) {
  const delays = useMemo(() => reactionDelays(seed), [seed]);
  const [phase, setPhase] = useState<Phase>("ready");
  const [trial, setTrial] = useState(0);
  const [last, setLast] = useState<number | null>(null);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const goAt = useRef(0);
  // Each wait gets a token, so a stale timer from an earlier (false-started) wait can't turn the screen green.
  const token = useRef(0);
  const later = useTimers();

  const finish = (all: AnswerRecord[]) => onFinish({ answers: all, score: reactionScore(all.map((a) => (a.outcome === "correct" ? a.timeMs : null))) });

  const record = (a: AnswerRecord) => {
    const all = [...answers, a];
    setAnswers(all);
    if (all.length >= REACTION_TRIALS) later(() => finish(all), 600);
    else setTrial(all.length);
  };

  const press = () => {
    const now = performance.now();
    if (phase === "ready" || phase === "result" || phase === "early") {
      if (answers.length >= REACTION_TRIALS) return;
      setPhase("waiting");
      const mine = ++token.current;
      later(() => {
        if (token.current !== mine) return;
        goAt.current = performance.now();
        setPhase("go");
      }, delays[answers.length]);
    } else if (phase === "waiting") {
      token.current++;
      setPhase("early");
      record(answer(answers.length, "false start", "wrong", 0, ["reaction-time"]));
    } else if (phase === "go") {
      const rt = now - goAt.current;
      setLast(Math.round(rt));
      setPhase("result");
      const ok = rt >= MIN_HUMAN_RT_MS;
      record(answer(answers.length, ok ? `${Math.round(rt)} ms` : `${Math.round(rt)} ms (anticipated)`, ok ? "correct" : "wrong", rt, ["reaction-time"]));
    }
  };
  useKeys(true, KEYS, press);

  const bg = phase === "go" ? "bg-good text-on-accent" : phase === "waiting" ? "bg-bad text-on-accent" : "bg-surface-2";
  const text =
    phase === "ready"
      ? "Press Space or tap to start. Wait for green, then press again as fast as you can."
      : phase === "waiting"
        ? "Wait for green…"
        : phase === "go"
          ? "Now!"
          : phase === "early"
            ? "Too early. That counts as a miss. Press to try the next one."
            : `${last} ms. Press for the next one.`;
  return (
    <GameFrame title="Reaction Time" stat={`Trial ${Math.min(trial + 1, REACTION_TRIALS)} / ${REACTION_TRIALS}`} onEnd={() => finish(answers)}>
      <button
        type="button"
        onPointerDown={press}
        className={`flex h-72 w-full select-none items-center justify-center rounded-xl px-6 text-center text-xl font-medium ${bg}`}
      >
        <span className={phase === "result" ? "num text-4xl" : ""}>{text}</span>
      </button>
    </GameFrame>
  );
}
