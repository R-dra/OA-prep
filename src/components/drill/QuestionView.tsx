import type { Question } from "@/lib/drills/types";
import { BarChartView, DataTableView, OrderBookView } from "./DataViews";
import { FigureView } from "./FigureView";

/** Renders a question's prompt. `compact` is used in the results review list. */
export function QuestionView({ question, compact = false }: { question: Question; compact?: boolean }) {
  const d = question.display;
  const promptCls = compact ? "text-sm" : "text-lg leading-relaxed sm:text-xl";
  switch (d.kind) {
    case "expression":
      return (
        <p className={`num font-medium ${compact ? "text-base" : "text-4xl sm:text-5xl"}`}>
          {d.expression}
          {question.inputLabels ? null : <span className="text-muted"> = ?</span>}
        </p>
      );
    case "sequence":
      return (
        <div>
          {!compact && <p className="mb-3 text-sm text-muted">Which number replaces the ?</p>}
          <ol className={`num flex flex-wrap gap-2 ${compact ? "text-sm" : "text-2xl sm:text-3xl"}`} aria-label="Sequence">
            {d.terms.map((t, i) => (
              <li key={i} className={`rounded-md border px-2.5 py-1 ${t === null ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface"}`}>
                {t === null ? <span aria-label="missing">?</span> : t}
              </li>
            ))}
          </ol>
        </div>
      );
    case "table":
    case "chart":
      return (
        <div className="space-y-4">
          {/* The review list shows tables small; charts are shown as tables there too. */}
          {d.kind === "chart" && !compact ? <BarChartView table={d.table} /> : <DataTableView table={d.table} compact={compact} />}
          <p className={promptCls}>{question.prompt}</p>
        </div>
      );
    case "orderbook":
      return (
        <div className="space-y-4">
          <OrderBookView bids={d.bids} asks={d.asks} compact={compact} />
          <p className={promptCls}>{question.prompt}</p>
        </div>
      );
    case "givens":
      return (
        <div className="space-y-3">
          <ul className={`num space-y-1 ${compact ? "text-xs" : "text-base sm:text-lg"}`}>
            {d.lines.map((l) => (
              <li key={l} className="border-l-2 border-line pl-3">
                {l}
              </li>
            ))}
          </ul>
          <p className={`font-medium ${promptCls}`}>{d.question}</p>
        </div>
      );
    case "figures":
      return (
        <div>
          {!compact && <p className="mb-3 text-sm text-muted">{question.prompt}</p>}
          <ol className="flex flex-wrap items-center gap-2" aria-label="Series">
            {d.frames.map((f, i) => (
              <li key={i}>
                <FigureView figure={f} size={compact ? 56 : 96} />
              </li>
            ))}
            <li aria-label="Next panel" className={`grid place-items-center rounded-md border-2 border-dashed border-accent text-accent ${compact ? "h-16 w-14" : "h-28 w-24"}`}>
              ?
            </li>
          </ol>
        </div>
      );
    case "premises":
      return (
        <div className="space-y-3">
          <ul className={`space-y-1 ${compact ? "text-xs" : "text-base sm:text-lg"}`}>
            {d.premises.map((p) => (
              <li key={p} className="border-l-2 border-line pl-3">
                {p}
              </li>
            ))}
          </ul>
          <p className={`font-medium ${promptCls}`}>{d.question}</p>
        </div>
      );
    case "passage":
      return (
        <div className="space-y-4">
          {compact ? (
            <p className="text-xs text-muted">Passage: {d.title}</p>
          ) : (
            <article className="rounded-lg border border-line bg-surface p-4 leading-relaxed">
              <h3 className="mb-1 text-sm font-medium text-muted">{d.title}</h3>
              <p>{d.text}</p>
            </article>
          )}
          <p className={`font-medium ${promptCls}`}>“{d.statement}”</p>
        </div>
      );
    case "scenario":
      return (
        <div className="space-y-3">
          <p className={promptCls}>{d.scenario}</p>
          {compact && (
            <ol className="space-y-0.5 text-xs text-muted">
              {d.responses.map((r, i) => (
                <li key={i}>
                  <span className="font-medium">{"ABCD"[i]}.</span> {r}
                </li>
              ))}
            </ol>
          )}
        </div>
      );
    default:
      return <p className={promptCls}>{question.prompt}</p>;
  }
}
