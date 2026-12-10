"use client";

import { useMemo, useRef, useState } from "react";
import { BALLOONS, balloonPayout, burstPoints, fmtPence, MAX_PUMPS, PENCE_PER_PUMP } from "@/lib/games/logic";
import type { AnswerRecord } from "@/lib/storage/types";
import { answer, GameFrame, useKeys, useTimers, type GameProps } from "./shared";

type Phase = "pumping" | "popped" | "banked" | "over";

export function RiskBalloons({ seed, onFinish }: GameProps) {
  const bursts = useMemo(() => burstPoints(seed), [seed]);
  const [i, setI] = useState(0);
  const [pumps, setPumps] = useState(0);
  const [phase, setPhase] = useState<Phase>("pumping");
  const [total, setTotal] = useState(0);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const startedAt = useRef(0);
  const later = useTimers();

  const settle = (pumped: number, popped: boolean) => {
    const pay = popped ? 0 : balloonPayout(pumped, bursts[i]);
    const a = answer(
      i,
      `${pumped} pumps, ${popped ? `burst at ${bursts[i]}` : `banked ${fmtPence(pay)} (would burst at ${bursts[i]})`}`,
      popped ? "wrong" : "correct",
      performance.now() - (startedAt.current || performance.now()),
      ["expected-value"],
      pay / 100,
    );
    const all = [...answers, a];
    const newTotal = total + pay;
    setAnswers(all);
    setTotal(newTotal);
    setPhase(popped ? "popped" : "banked");
    startedAt.current = 0;
    if (all.length >= BALLOONS) {
      later(() => setPhase("over"), 700);
      later(() => onFinish({ answers: all, score: newTotal }), 1400);
    } else
      later(() => {
        setI((n) => n + 1);
        setPumps(0);
        setPhase("pumping");
      }, 800);
  };

  const pump = () => {
    if (phase !== "pumping") return;
    if (!startedAt.current) startedAt.current = performance.now();
    const n = pumps + 1;
    setPumps(n);
    if (n >= bursts[i]) settle(n, true);
  };
  const bank = () => {
    if (phase !== "pumping" || pumps === 0) return;
    settle(pumps, false);
  };

  useKeys(phase === "pumping", ["Space", "Enter", "p", "b"], (k) => (k === "Space" || k === "p" ? pump() : bank()));

  const scale = 0.6 + (Math.min(pumps, MAX_PUMPS) / MAX_PUMPS) * 1.4;
  return (
    <GameFrame
      title="Risk Balloons"
      stat={`Balloon ${Math.min(i + 1, BALLOONS)} of ${BALLOONS} · banked ${fmtPence(total)}`}
      onEnd={() => onFinish({ answers, score: total })}
    >
      <div className="flex h-56 items-center justify-center" aria-hidden>
        {phase === "popped" ? (
          <span className="text-5xl font-semibold text-bad">POP</span>
        ) : (
          <div
            className={`rounded-full transition-transform duration-150 ${phase === "banked" ? "bg-good" : "bg-accent"}`}
            style={{ width: 64, height: 76, transform: `scale(${scale})` }}
          />
        )}
      </div>
      <p className="num mb-4 text-lg" role="status">
        {phase === "popped"
          ? `Burst at ${bursts[i]} pumps. Nothing banked.`
          : phase === "banked"
            ? `Banked ${fmtPence(balloonPayout(pumps, bursts[i]))}.`
            : phase === "over"
              ? `Total ${fmtPence(total)}`
              : `${pumps} pumps · worth ${fmtPence(pumps * PENCE_PER_PUMP)}`}
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={pump}
          disabled={phase !== "pumping"}
          className="min-h-12 rounded-lg bg-accent px-6 font-medium text-on-accent disabled:opacity-50"
        >
          Pump <kbd className="ml-1 text-xs opacity-80">Space</kbd>
        </button>
        <button
          type="button"
          onClick={bank}
          disabled={phase !== "pumping" || pumps === 0}
          className="min-h-12 rounded-lg border border-line px-6 font-medium disabled:opacity-50"
        >
          Bank <kbd className="ml-1 text-xs text-muted">Enter</kbd>
        </button>
      </div>
      <p className="mt-4 max-w-md text-center text-xs text-muted">
        Each pump adds {PENCE_PER_PUMP}p. Every balloon bursts somewhere between 1 and {MAX_PUMPS} pumps, with each point equally likely.
      </p>
    </GameFrame>
  );
}
