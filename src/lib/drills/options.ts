import type { RNG } from "../rng";

/**
 * Build a shuffled MCQ option list from the correct answer and a list of
 * mistake-based distractor candidates (in priority order).
 *
 * - Candidates equal to the correct answer, or duplicates, are dropped
 *   (comparison is on the displayed string, so 0.5 and 0.50 collide).
 * - If too few distinct mistakes remain, `fallback` supplies more
 *   (e.g. near-misses) until there are `count` options.
 */
export function buildOptions(
  rng: RNG,
  correct: string,
  candidates: string[],
  count: number,
  fallback: (k: number) => string,
): { options: string[]; correctIndex: number } {
  const seen = new Set<string>([correct]);
  const distractors: string[] = [];
  for (const c of candidates) {
    if (distractors.length >= count - 1) break;
    if (!c || seen.has(c)) continue;
    seen.add(c);
    distractors.push(c);
  }
  for (let k = 1; distractors.length < count - 1; k++) {
    if (k > 1000) throw new Error("buildOptions: could not find enough distractors");
    const c = fallback(k);
    if (!c || seen.has(c)) continue;
    seen.add(c);
    distractors.push(c);
  }
  const options = rng.shuffle([correct, ...distractors]);
  return { options, correctIndex: options.indexOf(correct) };
}

/** Alternating near-misses: +1, -1, +2, -2, … scaled by `step`. */
export function nearMiss(value: number, step = 1) {
  return (k: number) => {
    const mag = Math.ceil(k / 2) * step;
    return value + (k % 2 ? mag : -mag);
  };
}
