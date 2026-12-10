/**
 * Seeded stimulus generation and scoring for the cognitive games.
 * All randomness comes from the run seed, so a run can be replayed exactly.
 */
import { createRng } from "../rng";

export type GameId =
  | "reaction-time"
  | "digit-span"
  | "sequence-memory"
  | "visual-memory"
  | "risk-balloons"
  | "arrow-flanker"
  | "task-switching";

// ── Reaction time ───────────────────────────────────────────
export const REACTION_TRIALS = 8;
export const REACTION_DELAY = { min: 1200, max: 4000 };
/** A response this fast is treated as anticipation, not reaction. */
export const MIN_HUMAN_RT_MS = 100;
/** Score given when too few valid trials were completed. */
export const REACTION_FAIL_MS = 999;

export function reactionDelays(seed: string, n = REACTION_TRIALS): number[] {
  const rng = createRng(`rt:${seed}`);
  return Array.from({ length: n }, () => rng.int(REACTION_DELAY.min, REACTION_DELAY.max));
}

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Median of valid reaction times (ms). Needs at least half the trials to be valid. */
export function reactionScore(times: (number | null)[]): number {
  const valid = times.filter((t): t is number => t !== null && t >= MIN_HUMAN_RT_MS);
  if (valid.length < Math.ceil(times.length / 2)) return REACTION_FAIL_MS;
  return Math.round(median(valid));
}

// ── Digit span ──────────────────────────────────────────────
export const DIGIT_START = 3;
export const DIGIT_MAX = 14;
export const DIGIT_SHOW_MS = 800;
export const DIGIT_GAP_MS = 200;

/** Digits for an attempt; never the same digit twice in a row. */
export function digitSequence(seed: string, attempt: number, length: number): string {
  const rng = createRng(`ds:${seed}:${attempt}`);
  let out = "";
  while (out.length < length) {
    const d = String(rng.int(0, 9));
    if (d !== out.at(-1)) out += d;
  }
  return out;
}

export type SpanState = { length: number; missesAtLength: number; best: number; attempt: number; over: boolean };
export const initialSpan = (): SpanState => ({ length: DIGIT_START, missesAtLength: 0, best: 0, attempt: 0, over: false });

/** Correct → one longer. A miss gets one retry at the same length; two misses end the game. */
export function nextSpan(s: SpanState, correct: boolean): SpanState {
  if (correct) {
    const best = Math.max(s.best, s.length);
    return { length: Math.min(DIGIT_MAX, s.length + 1), missesAtLength: 0, best, attempt: s.attempt + 1, over: s.length >= DIGIT_MAX };
  }
  const misses = s.missesAtLength + 1;
  return { ...s, missesAtLength: misses, attempt: s.attempt + 1, over: misses >= 2 };
}

// ── Sequence memory ─────────────────────────────────────────
export const SEQ_GRID = 9;
export const SEQ_MAX = 40;
export const SEQ_FLASH_MS = 450;

/** One growing sequence per run: level L shows the first L cells. No cell repeats back to back. */
export function sequenceCells(seed: string, length = SEQ_MAX): number[] {
  const rng = createRng(`sq:${seed}`);
  const out: number[] = [];
  while (out.length < length) {
    const c = rng.int(0, SEQ_GRID - 1);
    if (c !== out.at(-1)) out.push(c);
  }
  return out;
}

// ── Visual memory ───────────────────────────────────────────
export const VISUAL_LIVES = 3;
export const VISUAL_MISTAKES_PER_LEVEL = 3;
export const VISUAL_SHOW_MS = 1000;

export function visualLevel(seed: string, level: number, attempt: number): { size: number; cells: number[] } {
  const tiles = level + 2;
  const size = level < 3 ? 3 : level < 6 ? 4 : level < 10 ? 5 : 6;
  const rng = createRng(`vm:${seed}:${level}:${attempt}`);
  const cells = rng.shuffle(Array.from({ length: size * size }, (_, i) => i)).slice(0, Math.min(tiles, size * size - 1));
  return { size, cells: cells.sort((a, b) => a - b) };
}

// ── Risk balloons ───────────────────────────────────────────
export const BALLOONS = 15;
export const PENCE_PER_PUMP = 5;
/** Burst points are uniform on 1..MAX_PUMPS, so the expected-value-maximising strategy is to stop around half way. */
export const MAX_PUMPS = 32;

export function burstPoints(seed: string, n = BALLOONS): number[] {
  const rng = createRng(`rb:${seed}`);
  return Array.from({ length: n }, () => rng.int(1, MAX_PUMPS));
}

/** Pence banked from a balloon: pumps × rate if you collect before the burst point, else 0. */
export function balloonPayout(pumps: number, burstAt: number): number {
  return pumps < burstAt ? pumps * PENCE_PER_PUMP : 0;
}

/** Expected payout of always pumping k times, for the solution text and tests. */
export function expectedPayout(k: number): number {
  return (k * PENCE_PER_PUMP * Math.max(0, MAX_PUMPS - k)) / MAX_PUMPS;
}

// ── Arrow flanker ───────────────────────────────────────────
export const FLANKER_TRIALS = 40;
export const FLANKER_LIMIT_MS = 1500;
export type FlankerTrial = { dir: "left" | "right"; congruent: boolean };

/** Exactly half congruent, half incongruent, each with balanced directions, in seeded order. */
export function flankerTrials(seed: string, n = FLANKER_TRIALS): FlankerTrial[] {
  const rng = createRng(`fl:${seed}`);
  const base: FlankerTrial[] = Array.from({ length: n }, (_, i) => ({
    dir: i % 2 === 0 ? "left" : "right",
    congruent: i % 4 < 2,
  }));
  return rng.shuffle(base);
}

export const flankerRow = (t: FlankerTrial) => {
  const mid = t.dir === "left" ? "←" : "→";
  const side = t.congruent ? mid : t.dir === "left" ? "→" : "←";
  return `${side}${side}${mid}${side}${side}`;
};

// ── Task switching ──────────────────────────────────────────
export const SWITCH_SECONDS = 60;
export const SWITCH_LETTERS = ["A", "E", "I", "U", "G", "K", "M", "R"];
export type SwitchTrial = { digit: number; letter: string; task: "number" | "letter" };

export function switchTrials(seed: string, n = 200): SwitchTrial[] {
  const rng = createRng(`ts:${seed}`);
  return Array.from({ length: n }, () => ({
    digit: rng.int(1, 9),
    letter: rng.pick(SWITCH_LETTERS),
    task: rng.chance(0.5) ? "number" : "letter",
  }));
}

/** "Yes" means: number task → the digit is even; letter task → the letter is a vowel. */
export function switchAnswer(t: SwitchTrial): boolean {
  return t.task === "number" ? t.digit % 2 === 0 : "AEIOU".includes(t.letter);
}

/** 135 → "£1.35", 40 → "40p". */
export const fmtPence = (p: number) => (p >= 100 ? `£${(p / 100).toFixed(2)}` : `${p}p`);

/** Correct minus wrong, floored at 0, so guessing fast doesn't pay. */
export function switchScore(answers: { outcome: string }[]): number {
  const c = answers.filter((a) => a.outcome === "correct").length;
  return Math.max(0, c - (answers.length - c));
}
