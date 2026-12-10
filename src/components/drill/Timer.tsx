import { fmtSeconds } from "@/lib/format";

/** Amber under 25% of the time left, red under 10%. */
export function timerTone(remainingMs: number, totalMs: number): "normal" | "amber" | "red" {
  const f = remainingMs / totalMs;
  if (f <= 0.1) return "red";
  if (f <= 0.25) return "amber";
  return "normal";
}

/** Milestone text for screen readers; it only changes a few times per run, so it isn't noisy. */
function milestone(remainingS: number): string {
  if (remainingS <= 10) return "10 seconds remaining";
  if (remainingS <= 30) return "30 seconds remaining";
  if (remainingS <= 60) return "1 minute remaining";
  return "";
}

export function Timer({ remainingMs, totalMs, label }: { remainingMs: number; totalMs: number; label: string }) {
  const tone = timerTone(remainingMs, totalMs);
  const color = tone === "red" ? "text-bad" : tone === "amber" ? "text-warn" : "text-fg";
  const bar = tone === "red" ? "bg-bad" : tone === "amber" ? "bg-warn" : "bg-accent";
  const pct = Math.max(0, Math.min(100, (remainingMs / totalMs) * 100));
  return (
    <div className="flex min-w-24 flex-col items-end gap-1">
      <div role="timer" aria-label={label} className={`num text-2xl font-semibold ${color}`}>
        {fmtSeconds(remainingMs / 1000)}
      </div>
      <div className="h-1 w-24 overflow-hidden rounded bg-surface-2" aria-hidden="true">
        <div className={`h-full ${bar}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {milestone(remainingMs / 1000)}
      </div>
    </div>
  );
}
