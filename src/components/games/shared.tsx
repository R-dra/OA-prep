"use client";

import { useEffect, useRef } from "react";
import type { AnswerRecord } from "@/lib/storage/types";

export type GameResult = { answers: AnswerRecord[]; score: number };
export type GameProps = { seed: string; onFinish: (r: GameResult) => void };

/** Header row used by every game: title, a live stat, and an End button. */
export function GameFrame({ title, stat, onEnd, children }: { title: string; stat: React.ReactNode; onEnd: () => void; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-4 sm:py-6">
      <div className="flex items-center justify-between gap-4 border-b border-line pb-3">
        <div className="text-sm font-medium">{title}</div>
        <div className="num text-sm text-muted" aria-live="polite">
          {stat}
        </div>
      </div>
      <div className="flex flex-1 flex-col items-center justify-center py-6">{children}</div>
      <div className="flex justify-end border-t border-line pt-3 text-sm">
        <button type="button" onClick={onEnd} className="rounded-md px-3 py-2 text-muted hover:bg-surface-2 hover:text-fg">
          End game
        </button>
      </div>
    </div>
  );
}

/** Run `fn` on these keys while `active`. */
export function useKeys(active: boolean, keys: string[], fn: (key: string) => void) {
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.target instanceof HTMLInputElement) return;
      const k = e.key === " " ? "Space" : e.key;
      if (keys.includes(k)) {
        e.preventDefault();
        fnRef.current(k);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, keys]);
}

/** Clears every timeout it scheduled when the component unmounts. */
export function useTimers() {
  const ids = useRef<number[]>([]);
  useEffect(() => {
    const list = ids.current;
    return () => list.forEach((id) => window.clearTimeout(id));
  }, []);
  return (fn: () => void, ms: number) => {
    ids.current.push(window.setTimeout(fn, ms));
  };
}

export const answer = (
  index: number,
  response: string,
  outcome: AnswerRecord["outcome"],
  timeMs: number,
  skills: AnswerRecord["skills"],
  marks?: number,
): AnswerRecord => ({ index, response, outcome, timeMs: Math.round(timeMs), skills, marks: marks ?? (outcome === "correct" ? 1 : 0) });

/** Event-time clock. Only call from handlers and timers, never while rendering. */
export const now = () => performance.now();
