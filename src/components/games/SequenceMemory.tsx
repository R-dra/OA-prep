"use client";

import { useMemo, useRef, useState } from "react";
import { SEQ_FLASH_MS, sequenceCells } from "@/lib/games/logic";
import type { AnswerRecord } from "@/lib/storage/types";
import { answer, GameFrame, useKeys, useTimers, type GameProps } from "./shared";

type Phase = "ready" | "show" | "input" | "over";
const KEYS = ["Space", "Enter", "1", "2", "3", "4", "5", "6", "7", "8", "9"];

export function SequenceMemory({ seed, onFinish }: GameProps) {
  const cells = useMemo(() => sequenceCells(seed), [seed]);
  const [level, setLevel] = useState(1);
  const [phase, setPhase] = useState<Phase>("ready");
  const [lit, setLit] = useState<number | null>(null);
  const [pos, setPos] = useState(0);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const startedInput = useRef(0);
  const later = useTimers();
  const best = level - 1;

  const show = () => {
    setPhase("show");
    for (let i = 0; i < level; i++) {
      later(() => setLit(cells[i]), i * (SEQ_FLASH_MS + 200) + 300);
      later(() => setLit(null), i * (SEQ_FLASH_MS + 200) + 300 + SEQ_FLASH_MS);
    }
    later(
      () => {
        setPos(0);
        setPhase("input");
        startedInput.current = performance.now();
      },
      level * (SEQ_FLASH_MS + 200) + 300,
    );
  };

  const tap = (c: number) => {
    if (phase !== "input") return;
    setLit(c);
    later(() => setLit((x) => (x === c ? null : x)), 150);
    if (c !== cells[pos]) {
      const a = answer(level - 1, `Level ${level}: missed at step ${pos + 1}`, "wrong", performance.now() - startedInput.current, ["working-memory"]);
      setPhase("over");
      setAnswers((all) => {
        const next = [...all, a];
        later(() => onFinish({ answers: next, score: best }), 700);
        return next;
      });
      return;
    }
    if (pos + 1 === level) {
      const a = answer(level - 1, `Level ${level}: correct`, "correct", performance.now() - startedInput.current, ["working-memory"]);
      setAnswers((all) => [...all, a]);
      setPhase("ready");
      setLevel(level + 1);
    } else setPos(pos + 1);
  };

  useKeys(phase === "ready" || phase === "input", KEYS, (k) => {
    if (phase === "ready" && (k === "Space" || k === "Enter")) show();
    else if (phase === "input" && /^[1-9]$/.test(k)) tap(Number(k) - 1);
  });

  return (
    <GameFrame title="Sequence Memory" stat={`Level ${level} · best ${best}`} onEnd={() => onFinish({ answers, score: best })}>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Grid">
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            type="button"
            disabled={phase !== "input"}
            onClick={() => tap(i)}
            aria-label={`Square ${i + 1}`}
            className={`num h-20 w-20 rounded-lg border text-xs text-muted sm:h-24 sm:w-24 ${lit === i ? "border-accent bg-accent" : "border-line bg-surface"}`}
          >
            {phase === "input" ? i + 1 : ""}
          </button>
        ))}
      </div>
      <p className="mt-4 min-h-6 text-sm text-muted">
        {phase === "ready" && (
          <button type="button" onClick={show} className="rounded-lg bg-accent px-5 py-2 font-medium text-on-accent">
            Watch {level} flash{level === 1 ? "" : "es"} <kbd className="ml-1 text-xs opacity-80">Space</kbd>
          </button>
        )}
        {phase === "show" && "Watch…"}
        {phase === "input" && `Repeat the sequence: ${pos} of ${level}. Keys 1–9 work too.`}
        {phase === "over" && "Missed one. Game over."}
      </p>
    </GameFrame>
  );
}
