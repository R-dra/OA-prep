"use client";

import { useMemo, useRef, useState } from "react";
import { VISUAL_LIVES, VISUAL_MISTAKES_PER_LEVEL, VISUAL_SHOW_MS, visualLevel } from "@/lib/games/logic";
import type { AnswerRecord } from "@/lib/storage/types";
import { answer, GameFrame, now, useKeys, useTimers, type GameProps } from "./shared";

type Phase = "ready" | "show" | "input" | "between" | "over";

export function VisualMemory({ seed, onFinish }: GameProps) {
  const [level, setLevel] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [lives, setLives] = useState(VISUAL_LIVES);
  const [phase, setPhase] = useState<Phase>("ready");
  const [found, setFound] = useState<number[]>([]);
  const [misses, setMisses] = useState<number[]>([]);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const inputAt = useRef(0);
  const later = useTimers();
  const { size, cells } = useMemo(() => visualLevel(seed, level, attempt), [seed, level, attempt]);
  const best = level - 1;

  const start = () => {
    setFound([]);
    setMisses([]);
    setPhase("show");
    later(() => {
      setPhase("input");
      inputAt.current = performance.now();
    }, VISUAL_SHOW_MS + 300);
  };
  useKeys(phase === "ready", ["Space", "Enter"], start);

  const endLevel = (ok: boolean, nMisses: number) => {
    const a = answer(
      answers.length,
      `Level ${level} (${cells.length} tiles): ${ok ? "cleared" : "failed"}${nMisses ? `, ${nMisses} wrong` : ""}`,
      ok ? "correct" : "wrong",
      now() - inputAt.current,
      ["working-memory"],
    );
    const all = [...answers, a];
    setAnswers(all);
    setPhase("between");
    if (ok) {
      later(() => {
        setLevel((l) => l + 1);
        setAttempt(0);
        setPhase("ready");
      }, 600);
      return;
    }
    const left = lives - 1;
    setLives(left);
    if (left <= 0) {
      setPhase("over");
      later(() => onFinish({ answers: all, score: best }), 900);
    } else
      later(() => {
        setAttempt((n) => n + 1);
        setPhase("ready");
      }, 900);
  };

  const tap = (i: number) => {
    if (phase !== "input" || found.includes(i) || misses.includes(i)) return;
    if (cells.includes(i)) {
      const f = [...found, i];
      setFound(f);
      if (f.length === cells.length) endLevel(true, misses.length);
    } else {
      const m = [...misses, i];
      setMisses(m);
      if (m.length >= VISUAL_MISTAKES_PER_LEVEL) endLevel(false, m.length);
    }
  };

  const px = size <= 4 ? "h-16 w-16 sm:h-20 sm:w-20" : "h-12 w-12 sm:h-16 sm:w-16";
  return (
    <GameFrame
      title="Visual Memory"
      stat={`Level ${level} · ${"♥".repeat(lives)}${"♡".repeat(VISUAL_LIVES - lives)} · best ${best}`}
      onEnd={() => onFinish({ answers, score: best })}
    >
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }} role="group" aria-label={`${size} by ${size} grid`}>
        {Array.from({ length: size * size }, (_, i) => {
          const on = (phase === "show" && cells.includes(i)) || found.includes(i) || ((phase === "between" || phase === "over") && cells.includes(i));
          const miss = misses.includes(i);
          return (
            <button
              key={i}
              type="button"
              disabled={phase !== "input"}
              onClick={() => tap(i)}
              aria-label={`Row ${Math.floor(i / size) + 1}, column ${(i % size) + 1}${found.includes(i) ? ", found" : ""}${miss ? ", wrong" : ""}`}
              className={`${px} rounded-md border transition-colors ${on ? "border-accent bg-accent" : miss ? "border-bad bg-bad/30" : "border-line bg-surface"}`}
            />
          );
        })}
      </div>
      <p className="mt-4 min-h-10 text-sm text-muted">
        {phase === "ready" && (
          <button type="button" onClick={start} className="rounded-lg bg-accent px-5 py-2 font-medium text-on-accent">
            Show {cells.length} tiles <kbd className="ml-1 text-xs opacity-80">Space</kbd>
          </button>
        )}
        {phase === "show" && "Memorise the lit tiles…"}
        {phase === "input" && `Tap the tiles that lit up: ${found.length} of ${cells.length}. ${VISUAL_MISTAKES_PER_LEVEL - misses.length} wrong taps left.`}
        {phase === "over" && "Out of lives."}
      </p>
    </GameFrame>
  );
}
