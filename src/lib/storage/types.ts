import type { Difficulty, ScoringRule, SkillTag } from "../drills/types";
import type { Outcome } from "../drills/scoring";
import type { PointsResult } from "../drills/points";

export type RunMode = "practice" | "ranked";

export type AnswerRecord = {
  index: number;
  /** MCQ: chosen option index as a string. Typed: the raw input. null when skipped / timed out. */
  response: string | null;
  outcome: Outcome;
  /** Marks earned (can be fractional or negative). Missing on very old records. */
  marks?: number;
  timeMs: number;
  skills: SkillTag[];
};

export type RunRecord = {
  version: 1;
  id: string;
  drillSlug: string;
  formatId: string;
  formatLabel: string;
  difficulty: Difficulty;
  mode: RunMode;
  /** Questions are regenerated from this seed on the results page, so runs stay small. */
  seed: string;
  startedAt: string;
  durationMs: number;
  scoring: ScoringRule;
  score: number;
  answers: AnswerRecord[];
  points?: PointsResult;
};

export type RunFilter = { drillSlug?: string; formatId?: string; mode?: RunMode };

export type Prefs = {
  instantFeedback: boolean;
  /** Last-used format per drill. */
  lastFormat: Record<string, string>;
};

export const DEFAULT_PREFS: Prefs = { instantFeedback: false, lastFormat: {} };

/**
 * Everything the app persists goes through this interface.
 * Phase 1 ships a localStorage implementation; a Supabase-backed one can
 * implement the same interface later without touching the UI.
 */
export interface ProgressStore {
  saveRun(run: RunRecord): Promise<void>;
  getRun(id: string): Promise<RunRecord | null>;
  listRuns(filter?: RunFilter): Promise<RunRecord[]>;
  getPrefs(): Promise<Prefs>;
  setPrefs(patch: Partial<Prefs>): Promise<Prefs>;
  clearAll(): Promise<void>;
}
