import type { Question } from "@/lib/drills/types";

/** Renders a question's prompt. `compact` is used in the results review list. */
export function QuestionView({ question, compact = false }: { question: Question; compact?: boolean }) {
  const d = question.display;
  if (d.kind === "expression") {
    return (
      <p className={`num font-medium ${compact ? "text-base" : "text-4xl sm:text-5xl"}`}>
        {d.expression} <span className="text-muted">= ?</span>
      </p>
    );
  }
  if (d.kind === "sequence") {
    return (
      <div>
        {!compact && <p className="mb-3 text-sm text-muted">Which number replaces the ?</p>}
        <ol className={`num flex flex-wrap gap-2 ${compact ? "text-sm" : "text-2xl sm:text-3xl"}`} aria-label="Sequence">
          {d.terms.map((t, i) => (
            <li
              key={i}
              className={`rounded-md border px-2.5 py-1 ${t === null ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface"}`}
            >
              {t === null ? <span aria-label="missing">?</span> : t}
            </li>
          ))}
        </ol>
      </div>
    );
  }
  return <p className={compact ? "text-sm" : "text-lg leading-relaxed sm:text-xl"}>{question.prompt}</p>;
}
