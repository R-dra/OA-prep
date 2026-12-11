"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { getDrill } from "@/lib/drills/registry";
import { DIFFICULTIES, resolveDrill, type Difficulty, type ResolvedDrill } from "@/lib/drills/types";
import { ANSWER_LABEL, SCORING_LABEL } from "@/lib/drills/labels";
import { sumMarks } from "@/lib/drills/scoring";
import { rankRun } from "@/lib/drills/points";
import { fmtSeconds } from "@/lib/format";
import { newSeed } from "@/lib/rng";
import { getStore, type RunMode, type RunRecord } from "@/lib/storage";
import { DrillRunner, type FinishedRun } from "./DrillRunner";
import { GameRunner, type GameResult } from "../games/GameRunner";

type Active = { drill: ResolvedDrill; seed: string; mode: RunMode; instantFeedback: boolean; startedAt: number; wallClock: string };

const KEY_HELP: Record<string, string> = {
  mcq: "Keyboard: 1–5 or A–E to answer.",
  "true-false-cannot-say": "Keyboard: T, F or C (or 1–3) to answer.",
  "typed-number": "Keyboard: type the number and press Enter.",
  range: "Keyboard: type low, Tab, type high, Enter.",
  "bid-ask": "Keyboard: type bid, Tab, type ask, Enter.",
  rank: "",
  "arb-board": "Keyboard: Enter submits, R resets, N skips to the next board.",
};

export function PlayClient({ slug }: { slug: string }) {
  use(browser("The drill runner uses the clock and saved settings in localStorage."));
  const config = getDrill(slug)!;
  const params = useSearchParams();
  const router = useRouter();

  const replaySeed = params.get("seed");
  const formats = config.formats ?? [];
  const [formatId, setFormatId] = useState(() => {
    const wanted = params.get("format");
    return formats.find((f) => f.id === wanted)?.id ?? formats[0]?.id ?? "standard";
  });
  const [mode, setMode] = useState<RunMode>(() => (params.get("mode") === "ranked" && !replaySeed && config.ranked ? "ranked" : "practice"));
  const [difficulty, setDifficulty] = useState<Difficulty>(() => {
    const d = params.get("difficulty") as Difficulty | null;
    return d && DIFFICULTIES.includes(d) ? d : config.defaultDifficulty;
  });
  const [instantFeedback, setInstantFeedback] = useState(false);
  const [active, setActive] = useState<Active | null>(null);
  const saving = useRef(false);

  useEffect(() => {
    getStore()
      .getPrefs()
      .then((p) => setInstantFeedback(p.instantFeedback));
  }, []);

  // Ranked runs use the format's fixed settings so scores are comparable.
  const resolved = resolveDrill(config, formatId, mode === "ranked" ? undefined : difficulty);
  const format = formats.find((f) => f.id === formatId);
  const difficultyFixed = mode === "ranked" || !!format?.difficulty;

  const start = useCallback(() => {
    saving.current = false;
    setActive({ drill: resolved, seed: replaySeed ?? newSeed(), mode, instantFeedback: mode === "practice" && instantFeedback, startedAt: performance.now(), wallClock: new Date().toISOString() });
  }, [resolved, replaySeed, mode, instantFeedback]);

  const save = useCallback(
    async (answers: RunRecord["answers"], score: number, durationMs: number) => {
      if (!active || saving.current) return;
      saving.current = true;
      const store = getStore();
      const { drill } = active;
      const run: RunRecord = {
        version: 1,
        id: crypto.randomUUID(),
        drillSlug: slug,
        formatId: drill.formatId,
        formatLabel: drill.formatLabel,
        difficulty: drill.difficulty,
        mode: active.mode,
        seed: active.seed,
        startedAt: active.wallClock,
        durationMs: Math.round(durationMs),
        scoring: drill.scoring,
        score,
        answers,
      };
      if (active.mode === "ranked") {
        const previous = await store.listRuns({ drillSlug: slug, formatId: drill.formatId, mode: "ranked" });
        run.points = rankRun(
          score,
          previous.map((r) => r.score),
          { key: `${slug}:${drill.formatId}`, ...drill.baseline, lowerIsBetter: config.game?.lowerIsBetter },
        );
      }
      await store.saveRun(run);
      await store.setPrefs({ lastFormat: { ...(await store.getPrefs()).lastFormat, [slug]: drill.formatId } });
      router.push(`/drills/${slug}/results?run=${run.id}`);
    },
    [active, router, slug, config.game?.lowerIsBetter],
  );

  const onFinish = useCallback((finished: FinishedRun) => active && save(finished.answers, sumMarks(active.drill.scoring, finished.answers), (finished.endedAt ?? performance.now()) - finished.startedAt), [active, save]);
  const onGameFinish = useCallback((r: GameResult) => active && save(r.answers, r.score, performance.now() - active.startedAt), [active, save]);

  // Enter starts from the setup screen.
  useEffect(() => {
    if (active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && !(e.target instanceof HTMLButtonElement) && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, start]);

  if (active && config.game) {
    return <GameRunner key={active.seed + active.startedAt} id={config.game.id} seed={active.seed} onFinish={onGameFinish} />;
  }
  if (active) {
    return <DrillRunner key={active.seed + active.startedAt} drill={active.drill} seed={active.seed} mode={active.mode} instantFeedback={active.instantFeedback} startedAt={active.startedAt} onFinish={onFinish} />;
  }

  const count = resolved.questionCount;
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <Link href={`/drills/${slug}`} className="text-sm text-muted hover:text-fg">
        ← About {config.title}
      </Link>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">{config.title}</h1>
      <p className="mt-1 text-muted">{config.summary}</p>

      {replaySeed && (
        <p className="mt-4 rounded-md border border-line bg-surface-2 px-3 py-2 text-sm">
          Replaying question set <span className="num">{replaySeed}</span>. Replays are practice only.{" "}
          <Link href={`/drills/${slug}/play`} className="text-accent underline">
            New set
          </Link>
        </p>
      )}

      <div className="mt-6 space-y-6">
        {formats.length > 1 && (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Format</legend>
            <div className="flex flex-wrap gap-2">
              {formats.map((f) => (
                <label
                  key={f.id}
                  className={`cursor-pointer rounded-md border px-3 py-1.5 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                    f.id === formatId ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface hover:border-muted"
                  }`}
                >
                  <input type="radio" name="format" value={f.id} checked={f.id === formatId} onChange={() => setFormatId(f.id)} className="sr-only" />
                  {f.label}
                </label>
              ))}
            </div>
            {format?.description && <p className="mt-2 text-sm text-muted">{format.description}</p>}
          </fieldset>
        )}

        <fieldset>
          <legend className="mb-2 text-sm font-medium">Mode</legend>
          <div className="inline-flex rounded-md border border-line p-0.5">
            {(["practice", "ranked"] as const).map((m) => {
              const disabled = m === "ranked" && (!resolved.ranked || !!replaySeed);
              return (
                <label
                  key={m}
                  className={`rounded px-3 py-1.5 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                    disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"
                  } ${mode === m ? "bg-accent text-on-accent" : "text-muted hover:text-fg"}`}
                >
                  <input type="radio" name="mode" value={m} checked={mode === m} disabled={disabled} onChange={() => setMode(m)} className="sr-only" />
                  {m === "practice" ? "Practice" : "Ranked"}
                </label>
              );
            })}
          </div>
          <p className="mt-2 text-sm text-muted">
            {mode === "ranked" && config.game
              ? "A fresh seeded run. Your score earns up to 1000 points."
              : mode === "ranked"
                ? "Fixed settings and a fresh question set. Feedback is held until the end, and your score earns up to 1000 points."
                : "Choose your own settings. Nothing counts towards points."}
          </p>
        </fieldset>

        {config.game && (
          <p className="rounded-md border border-line bg-surface-2 px-3 py-2 text-sm">
            <span className="font-medium">Score:</span> {config.game.scoreNote}
          </p>
        )}

        {mode === "practice" && !config.game && (
          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-sm">
              Difficulty
              <select value={resolved.difficulty} disabled={difficultyFixed} onChange={(e) => setDifficulty(e.target.value as Difficulty)} className="rounded-md border border-line bg-surface px-2 py-1 disabled:opacity-50">
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d[0].toUpperCase() + d.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={instantFeedback}
                onChange={(e) => {
                  setInstantFeedback(e.target.checked);
                  void getStore().setPrefs({ instantFeedback: e.target.checked });
                }}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              Instant feedback
            </label>
          </div>
        )}

        {!config.game && (
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line text-sm sm:grid-cols-4">
            {[
              ["Questions", typeof count === "number" ? String(count) : "Until time's up"],
              [resolved.timing.mode === "total" ? "Time" : "Per question", fmtSeconds(resolved.timing.seconds)],
              ["Answer", ANSWER_LABEL[resolved.answerType]],
              ["Scoring", SCORING_LABEL[resolved.scoring]],
            ].map(([k, v]) => (
              <div key={k} className="bg-surface px-3 py-2">
                <dt className="text-xs text-muted">{k}</dt>
                <dd className="num mt-0.5">{v}</dd>
              </div>
            ))}
          </dl>
        )}

        <div>
          <button type="button" onClick={start} className="min-h-12 rounded-lg bg-accent px-6 font-medium text-on-accent hover:bg-accent-strong">
            Start {mode === "ranked" ? "ranked run" : "practice"}
          </button>
          <p className="mt-3 text-xs text-muted">
            {config.game ? (
              <>
                Press <kbd>Enter</kbd> to open the game. Instructions are on the next screen.
              </>
            ) : (
              <>
                {KEY_HELP[resolved.answerType]} {resolved.answerType !== "arb-board" && <><kbd>S</kbd> skips. </>}Press <kbd>Enter</kbd> to start.
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
