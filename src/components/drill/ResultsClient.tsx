"use client";

import { use, useEffect, useMemo, useState } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getDrill } from "@/lib/drills/registry";
import { resolveDrill } from "@/lib/drills/types";
import { describeResponse, questionAt, runStats, shareText } from "@/lib/drills/run";
import { SCORING_LABEL } from "@/lib/drills/labels";
import { PARTIAL_SCORING } from "@/lib/drills/scoring";
import { fmt, ordinal } from "@/lib/format";
import { getStore, type RunRecord } from "@/lib/storage";
import { QuestionView } from "./QuestionView";
import { fmtPence } from "@/lib/games/logic";
import { SITE_NAME } from "@/lib/site";

export function ResultsClient({ slug }: { slug: string }) {
  use(browser("Results are read from localStorage."));
  const config = getDrill(slug)!;
  const runId = useSearchParams().get("run");
  const [run, setRun] = useState<RunRecord | null | undefined>(undefined);

  useEffect(() => {
    let live = true;
    const load = runId
      ? getStore().getRun(runId)
      : getStore()
          .listRuns({ drillSlug: slug })
          .then((rs) => rs.at(-1) ?? null);
    load.then((r) => live && setRun(r));
    return () => {
      live = false;
    };
  }, [runId, slug]);

  if (run === undefined) return <div className="mx-auto w-full max-w-3xl px-4 py-10 text-muted">Loading results…</div>;
  if (run === null)
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-10">
        <p>We couldn&apos;t find that run on this device.</p>
        <Link href={`/drills/${slug}/play`} className="mt-3 inline-block text-accent underline">
          Play {config.title}
        </Link>
      </div>
    );
  return config.game ? <GameResults run={run} slug={slug} /> : <Results run={run} slug={slug} />;
}

function gameScoreText(slug: string, score: number) {
  const g = getDrill(slug)!.game!;
  return g.id === "risk-balloons" ? fmtPence(score) : `${fmt(score, 0)} ${g.scoreUnit}`;
}

function GameResults({ run, slug }: { run: RunRecord; slug: string }) {
  const config = getDrill(slug)!;
  const [copied, setCopied] = useState(false);
  const correct = run.answers.filter((a) => a.outcome === "correct").length;
  const grid = run.answers.map((a) => (a.outcome === "correct" ? "🟩" : a.outcome === "wrong" ? "🟥" : "⬜")).join("");
  const share = [
    `${SITE_NAME} · ${config.title}`,
    grid,
    `${gameScoreText(slug, run.score)}${run.points ? ` · ${run.points.points} pts${run.points.estimated ? " (est.)" : ""}` : ""}`,
  ].join("\n");
  const again = `/drills/${slug}/play?mode=${run.mode}`;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">{config.title}</h1>
        <span className={`rounded px-2 py-0.5 text-xs ${run.mode === "ranked" ? "bg-accent-soft text-accent" : "bg-surface-2 text-muted"}`}>
          {run.mode === "ranked" ? "Ranked" : "Practice"}
        </span>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-3">
        <Stat label="Score" value={gameScoreText(slug, run.score)} hint={config.game!.scoreNote} />
        <Stat label="Trials" value={String(run.answers.length)} hint={`${correct} successful`} />
        {run.points ? (
          <Stat
            label={run.points.estimated ? "Points (estimated)" : "Points"}
            value={String(run.points.points)}
            hint={`${ordinal(Math.round(run.points.percentile))} percentile${run.points.estimated ? " vs. estimated baseline" : ""}`}
          />
        ) : (
          <Stat label="Points" value="—" hint="Practice runs don't earn points" />
        )}
      </dl>
      {run.points?.estimated && (
        <p className="mt-2 text-xs text-muted">Percentiles are estimated from a modelled score distribution until enough real ranked runs exist.</p>
      )}
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={again} className="rounded-lg bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-strong">
          Play again
        </Link>
      </div>
      <section aria-labelledby="share-h" className="mt-8">
        <div className="flex items-center justify-between">
          <h2 id="share-h" className="text-sm font-medium">
            Share
          </h2>
          <button
            type="button"
            onClick={() =>
              navigator.clipboard.writeText(share).then(
                () => setCopied(true),
                () => setCopied(false),
              )
            }
            className="rounded-md border border-line px-3 py-1 text-sm hover:border-accent"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <pre className="mt-2 overflow-x-auto rounded-lg border border-line bg-surface p-3 text-sm leading-snug">{share}</pre>
      </section>
      <section aria-labelledby="trials-h" className="mt-8">
        <h2 id="trials-h" className="text-sm font-medium">
          Trials
        </h2>
        {run.answers.length === 0 && <p className="mt-2 text-sm text-muted">No trials completed.</p>}
        <ol className="mt-2 divide-y divide-line rounded-lg border border-line bg-surface text-sm">
          {run.answers.map((a, i) => {
            const tone = a.outcome === "correct" ? "text-good" : a.outcome === "wrong" ? "text-bad" : "text-muted";
            return (
              <li key={i} className="flex items-baseline gap-3 px-3 py-2">
                <span className={`num w-5 shrink-0 font-semibold ${tone}`} aria-label={a.outcome}>
                  {a.outcome === "correct" ? "✓" : a.outcome === "wrong" ? "✗" : "–"}
                </span>
                <span className="num w-7 shrink-0 text-xs text-muted">{i + 1}</span>
                <span className="num min-w-0 flex-1">{a.response}</span>
                <span className="num text-xs text-muted">{a.timeMs} ms</span>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function Results({ run, slug }: { run: RunRecord; slug: string }) {
  const config = getDrill(slug)!;
  const drill = useMemo(() => resolveDrill(config, run.formatId, run.difficulty), [config, run.formatId, run.difficulty]);
  // Questions are rebuilt from the run's seed: same seed, same questions.
  const questions = useMemo(() => run.answers.map((a) => questionAt(drill, run.seed, a.index)), [drill, run]);
  const stats = runStats(run.answers);
  const total = typeof drill.questionCount === "number" ? drill.questionCount : undefined;
  const share = shareText(run, config.title, total);
  const [copied, setCopied] = useState(false);
  const partial = PARTIAL_SCORING.includes(run.scoring);

  const again = `/drills/${slug}/play?format=${run.formatId}&mode=${run.mode}`;
  const replay = `/drills/${slug}/play?format=${run.formatId}&difficulty=${run.difficulty}&seed=${run.seed}`;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          {config.title} <span className="text-muted">· {run.formatLabel}</span>
        </h1>
        <span className={`rounded px-2 py-0.5 text-xs ${run.mode === "ranked" ? "bg-accent-soft text-accent" : "bg-surface-2 text-muted"}`}>
          {run.mode === "ranked" ? "Ranked" : "Practice"} · {run.difficulty}
        </span>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
        <Stat label="Score" value={fmt(run.score, 2)} hint={SCORING_LABEL[run.scoring]} />
        <Stat
          label={partial ? "Hit rate" : "Accuracy"}
          value={`${Math.round(stats.accuracy * 100)}%`}
          hint={`${stats.correct} of ${stats.correct + stats.wrong} ${partial ? "captured" : "attempted"}`}
        />
        <Stat label="Avg time" value={`${(stats.avgTimeMs / 1000).toFixed(1)}s`} hint={`${stats.answered}${total ? ` of ${total}` : ""} answered`} />
        {run.points ? (
          <Stat
            label={run.points.estimated ? "Points (estimated)" : "Points"}
            value={String(run.points.points)}
            hint={`${ordinal(Math.round(run.points.percentile))} percentile${run.points.estimated ? " vs. estimated baseline" : ""}`}
          />
        ) : (
          <Stat label="Points" value="—" hint="Practice runs don't earn points" />
        )}
      </dl>
      {run.points?.estimated && (
        <p className="mt-2 text-xs text-muted">
          Percentiles are estimated from a modelled score distribution until enough real ranked runs exist for this format.
        </p>
      )}

      <div className="mt-6 flex flex-wrap gap-2">
        <Link href={again} className="rounded-lg bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-strong">
          Play again
        </Link>
        <Link href={replay} className="rounded-lg border border-line bg-surface px-4 py-2 hover:border-accent">
          Replay this set
        </Link>
      </div>

      <section aria-labelledby="share-h" className="mt-8">
        <div className="flex items-center justify-between">
          <h2 id="share-h" className="text-sm font-medium">
            Share
          </h2>
          <button
            type="button"
            onClick={() =>
              navigator.clipboard.writeText(share).then(
                () => setCopied(true),
                () => setCopied(false),
              )
            }
            className="rounded-md border border-line px-3 py-1 text-sm hover:border-accent"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
        <pre className="mt-2 overflow-x-auto rounded-lg border border-line bg-surface p-3 text-sm leading-snug">{share}</pre>
        <span className="sr-only" aria-live="polite">
          {copied ? "Copied to clipboard" : ""}
        </span>
      </section>

      <section aria-labelledby="review-h" className="mt-8">
        <h2 id="review-h" className="text-sm font-medium">
          Review
        </h2>
        {run.answers.length === 0 && <p className="mt-2 text-sm text-muted">No questions answered.</p>}
        <ol className="mt-2 divide-y divide-line rounded-lg border border-line bg-surface">
          {run.answers.map((a, i) => {
            const q = questions[i];
            const tone = a.outcome === "correct" ? "text-good" : a.outcome === "wrong" ? "text-bad" : "text-muted";
            const mark = a.outcome === "correct" ? "✓" : a.outcome === "wrong" ? "✗" : "–";
            return (
              <li key={i} className="px-3 py-3">
                <details open={a.outcome !== "correct"}>
                  <summary className="flex cursor-pointer list-none items-start gap-3">
                    <span className={`num w-5 shrink-0 font-semibold ${tone}`} aria-label={a.outcome}>
                      {mark}
                    </span>
                    <span className="num w-7 shrink-0 text-xs leading-6 text-muted">{a.index + 1}</span>
                    <span className="min-w-0 flex-1">
                      <QuestionView question={q} compact />
                      <span className="num mt-1 block text-xs text-muted">
                        You: <span className={tone}>{describeResponse(q, drill.answerType, a.response)}</span> · Answer:{" "}
                        <span className="text-fg">{q.answerText}</span>
                        {partial && a.marks !== undefined && <> · {fmt(a.marks, 3)} pts</>} · {(a.timeMs / 1000).toFixed(1)}s
                      </span>
                    </span>
                  </summary>
                  <p className="mt-2 pl-[3.75rem] text-sm whitespace-pre-line text-muted">{q.solution}</p>
                </details>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="bg-surface px-3 py-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="num mt-1 text-2xl font-semibold">{value}</dd>
      {hint && <dd className="mt-0.5 text-xs text-muted">{hint}</dd>}
    </div>
  );
}
