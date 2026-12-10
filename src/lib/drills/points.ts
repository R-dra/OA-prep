import { createRng } from "../rng";

export const MAX_POINTS = 1000;
/** Below this many stored ranked runs, percentiles come from the seeded baseline. */
export const MIN_REAL_SAMPLE = 30;
const BASELINE_SIZE = 500;

/** Seeded normal samples (Box–Muller), identical on every device. */
export function baselineDistribution(key: string, mean: number, sd: number, n = BASELINE_SIZE): number[] {
  const rng = createRng(`baseline:${key}`);
  const out: number[] = [];
  while (out.length < n) {
    const u = 1 - rng.next();
    const v = rng.next();
    const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    out.push(Math.round((mean + sd * z) * 4) / 4);
  }
  return out;
}

/** Share of `others` strictly below `score`, counting ties as half. Returns 0–100. */
export function percentile(score: number, others: number[]): number {
  if (others.length === 0) return 50;
  let below = 0;
  let ties = 0;
  for (const o of others) {
    if (o < score) below++;
    else if (o === score) ties++;
  }
  return (100 * (below + ties / 2)) / others.length;
}

export function pointsFromPercentile(p: number): number {
  return Math.round((MAX_POINTS * Math.min(100, Math.max(0, p))) / 100);
}

export type PointsResult = { percentile: number; points: number; estimated: boolean; sampleSize: number };

export function rankRun(
  score: number,
  storedScores: number[],
  baseline: { key: string; mean: number; sd: number; lowerIsBetter?: boolean },
): PointsResult {
  const estimated = storedScores.length < MIN_REAL_SAMPLE;
  const pool = estimated ? baselineDistribution(baseline.key, baseline.mean, baseline.sd) : storedScores;
  // For lower-is-better scores (reaction time), negate everything so "above more people" still means better.
  const p = baseline.lowerIsBetter ? percentile(-score, pool.map((x) => -x)) : percentile(score, pool);
  return { percentile: p, points: pointsFromPercentile(p), estimated, sampleSize: pool.length };
}
