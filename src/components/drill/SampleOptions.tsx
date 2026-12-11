import { parseFigure } from "@/lib/drills/generators/figureSeries";
import type { Question } from "@/lib/drills/types";
import { describeFigure, FigureView } from "./FigureView";

/** Read-only answer options for samples and previews. `reveal` marks the correct one. */
export function SampleOptions({ question, reveal = false, small = false }: { question: Question; reveal?: boolean; small?: boolean }) {
  if (!question.options) return null;
  const figures = question.display.kind === "figures";
  return (
    <ol className={`mt-3 flex flex-wrap gap-2 ${small ? "text-xs" : "text-sm"}`}>
      {question.options.map((o, i) => {
        const right = reveal && i === question.correctIndex;
        return (
          <li
            key={o}
            className={`num flex items-center gap-1 rounded border px-2 py-1 transition-colors ${right ? "border-good bg-good-soft text-good" : "border-line"}`}
          >
            <span className="text-muted">{"ABCDE"[i]}</span>
            {figures ? <FigureView figure={parseFigure(o)} size={small ? 32 : 44} label={describeFigure(parseFigure(o))} /> : o}
          </li>
        );
      })}
    </ol>
  );
}
