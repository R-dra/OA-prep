"use client";

import { useEffect, useMemo, useState } from "react";
import { getDrill } from "@/lib/drills/registry";
import { questionAt } from "@/lib/drills/run";
import { resolveDrill } from "@/lib/drills/types";
import { QuestionView } from "../drill/QuestionView";
import { SampleOptions } from "../drill/SampleOptions";

/** How long each example shows before the answer appears, and how long the answer stays (ms). */
export const PREVIEW_ASK_MS = 2200;
export const PREVIEW_REVEAL_MS = 1300;
export const PREVIEW_EXAMPLES = 3;

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Looping demo for a drill card: a few real questions from the drill's own
 * generator (fixed seed, so it's the same every time), each followed by its answer.
 */
export default function DrillPreview({ slug }: { slug: string }) {
  const config = getDrill(slug)!;
  const drill = useMemo(() => resolveDrill(config), [config]);
  const questions = useMemo(
    () => (config.game ? [] : Array.from({ length: PREVIEW_EXAMPLES }, (_, i) => questionAt(drill, `preview:${slug}`, i))),
    [config.game, drill, slug],
  );
  const [step, setStep] = useState(0); // even = asking, odd = answer shown
  const [still] = useState(reducedMotion);

  useEffect(() => {
    if (still || questions.length === 0) return;
    const id = window.setTimeout(() => setStep((s) => (s + 1) % (questions.length * 2)), step % 2 === 0 ? PREVIEW_ASK_MS : PREVIEW_REVEAL_MS);
    return () => window.clearTimeout(id);
  }, [step, still, questions.length]);

  const q = questions[Math.floor(step / 2)];
  const reveal = step % 2 === 1;
  const timing = drill.timing;
  const count = typeof drill.questionCount === "number" ? `${drill.questionCount} ${config.game ? "trials" : "questions"}` : "As many as you can";
  const clock = `${Math.round(timing.seconds / 60) >= 1 && timing.seconds % 60 === 0 ? `${timing.seconds / 60} min` : `${timing.seconds} s`}${timing.mode === "per-question" ? " each" : ""}`;

  return (
    <div className="w-[23rem] overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
      <div className="border-b border-line px-4 pt-3 pb-2">
        <div className="text-sm font-semibold">{config.title}</div>
        <div className="num mt-0.5 text-xs text-muted">
          {count} · {clock}
        </div>
      </div>
      <div className="relative max-h-80 min-h-32 overflow-hidden px-4 py-3">
        {q ? (
          <div key={Math.floor(step / 2)} className="preview-in">
            <QuestionView question={q} compact />
            {q.options ? (
              <SampleOptions question={q} reveal={reveal} small />
            ) : (
              <p className={`num mt-3 text-xs transition-opacity ${reveal ? "text-good opacity-100" : "opacity-0"}`}>Answer: {q.answerText}</p>
            )}
          </div>
        ) : (
          <div className="space-y-2 text-sm text-muted">
            <p>{config.about.tests}</p>
            {config.game && <p className="text-fg">Score: {config.game.scoreNote}</p>}
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-surface to-transparent" />
      </div>
      {questions.length > 1 && (
        <div className="flex gap-1 px-4 pb-3" aria-hidden>
          {questions.map((_, i) => (
            <span key={i} className={`h-1 flex-1 rounded-full ${i === Math.floor(step / 2) ? "bg-accent" : "bg-line"}`} />
          ))}
        </div>
      )}
    </div>
  );
}
