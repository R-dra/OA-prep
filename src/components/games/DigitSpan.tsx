"use client";

import { useEffect, useRef, useState } from "react";
import { DIGIT_GAP_MS, DIGIT_SHOW_MS, digitSequence, initialSpan, nextSpan, type SpanState } from "@/lib/games/logic";
import type { AnswerRecord } from "@/lib/storage/types";
import { answer, GameFrame, useKeys, useTimers, type GameProps } from "./shared";

type Phase = "ready" | "show" | "input" | "feedback";

export function DigitSpan({ seed, onFinish }: GameProps) {
  const [span, setSpan] = useState<SpanState>(initialSpan);
  const [phase, setPhase] = useState<Phase>("ready");
  const [shown, setShown] = useState<string | null>(null);
  const [value, setValue] = useState("");
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [lastOk, setLastOk] = useState<boolean | null>(null);
  const [lastDigits, setLastDigits] = useState("");
  const inputAt = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const later = useTimers();
  const digits = digitSequence(seed, span.attempt, span.length);

  const start = () => {
    setPhase("show");
    digits.split("").forEach((d, i) => {
      later(() => setShown(d), i * (DIGIT_SHOW_MS + DIGIT_GAP_MS));
      later(() => setShown(null), i * (DIGIT_SHOW_MS + DIGIT_GAP_MS) + DIGIT_SHOW_MS);
    });
    later(
      () => {
        setPhase("input");
        inputAt.current = performance.now();
      },
      digits.length * (DIGIT_SHOW_MS + DIGIT_GAP_MS),
    );
  };
  useKeys(phase === "ready", ["Space", "Enter"], start);

  useEffect(() => {
    if (phase === "input") input.current?.focus();
  }, [phase]);

  const submit = () => {
    const ok = value === digits;
    const a = answer(span.attempt, `${digits.length} digits: ${value || "—"} (was ${digits})`, ok ? "correct" : "wrong", performance.now() - inputAt.current, [
      "working-memory",
    ]);
    const all = [...answers, a];
    const next = nextSpan(span, ok);
    setAnswers(all);
    setLastOk(ok);
    setLastDigits(digits);
    setValue("");
    setPhase("feedback");
    if (next.over) later(() => onFinish({ answers: all, score: next.best }), 900);
    else
      later(() => {
        setSpan(next);
        setPhase("ready");
      }, 900);
  };

  return (
    <GameFrame title="Digit Span" stat={`Length ${span.length} · best ${span.best}`} onEnd={() => onFinish({ answers, score: span.best })}>
      {phase === "ready" && (
        <button type="button" onClick={start} className="rounded-lg bg-accent px-6 py-3 font-medium text-on-accent">
          Show {span.length} digits <kbd className="ml-1 text-xs opacity-80">Space</kbd>
        </button>
      )}
      {phase === "show" && (
        <div className="num h-32 text-8xl font-semibold" aria-live="assertive">
          {shown ?? ""}
        </div>
      )}
      {phase === "input" && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="flex w-full max-w-md gap-2"
        >
          <label htmlFor="digits" className="sr-only">
            Type the digits in order
          </label>
          <input
            id="digits"
            ref={input}
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="Type the digits"
            className="num min-h-14 w-full rounded-lg border border-line bg-surface px-4 text-3xl tracking-[0.3em] outline-none focus:border-accent"
          />
          <button type="submit" className="min-h-14 rounded-lg bg-accent px-5 font-medium text-on-accent">
            Enter
          </button>
        </form>
      )}
      {phase === "feedback" && (
        <p role="status" className={`text-2xl font-medium ${lastOk ? "text-good" : "text-bad"}`}>
          {lastOk ? "Correct" : `It was ${lastDigits}`}
        </p>
      )}
    </GameFrame>
  );
}
