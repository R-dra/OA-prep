import type { RNG } from "../rng";
import type { GameId } from "../games/logic";

export type SkillTag =
  // speed & numeracy
  | "addition"
  | "subtraction"
  | "multiplication"
  | "division"
  | "percentages"
  | "decimals"
  | "fractions"
  | "sequences-arithmetic"
  | "sequences-geometric"
  | "sequences-composite"
  | "table-reading"
  // markets & estimation
  | "basic-probability"
  | "combinatorics"
  | "conditional-probability"
  | "expected-value"
  | "estimation"
  | "order-books"
  | "market-making"
  | "business-maths"
  // reasoning
  | "pattern-recognition"
  | "verbal-logic"
  | "judgement"
  // cognitive
  | "working-memory"
  | "reaction-time"
  | "attention";

export type Difficulty = "easy" | "medium" | "hard";
export const DIFFICULTIES: readonly Difficulty[] = ["easy", "medium", "hard"];

export type DrillCategory =
  | "speed-numeracy"
  | "markets-estimation"
  | "reasoning"
  | "cognitive-games";

export type AnswerType =
  | "mcq"
  | "typed-number"
  | "true-false-cannot-say"
  | "range"
  | "rank"
  | "bid-ask";

export type ScoringRule =
  | "plus-one"
  | "plus-minus"
  | "negative-marking"
  | "interval-ratio"
  | "rank-distance"
  | "market-width"
  | "log-distance";

export type Timing = { mode: "total" | "per-question"; seconds: number };

/** How a question's prompt is shown. Generators pick the richest fitting form. */
export type QuestionDisplay =
  | { kind: "text" }
  | { kind: "expression"; expression: string }
  /** Terms may be strings for fractions such as "9/2". */
  | { kind: "sequence"; terms: (number | string | null)[] }
  | { kind: "table"; table: DataTable }
  | { kind: "chart"; table: DataTable }
  | { kind: "orderbook"; bids: BookLevel[]; asks: BookLevel[] }
  | { kind: "givens"; lines: string[]; question: string }
  /** Figure series: frames are figure objects; options are their JSON keys. */
  | { kind: "figures"; frames: import("./generators/figureSeries").Figure[] }
  /** Premises + question (Logical Statements). */
  | { kind: "premises"; premises: string[]; question: string }
  /** Passage + statement (Verbal Statements). */
  | { kind: "passage"; title: string; text: string; statement: string }
  /** Scenario + responses to rank (Situational Judgement). */
  | { kind: "scenario"; scenario: string; responses: string[] }

export type DataTable = {
  title: string;
  unit: string;
  rowHeader: string;
  rows: string[];
  cols: string[];
  values: number[][];
};

/** One price level of an order book. */
export type BookLevel = { price: number; size: number };

export type Question = {
  prompt: string;
  display: QuestionDisplay;
  skills: SkillTag[];
  /** Canonical answer as shown to the user. */
  answerText: string;
  /** Numeric answer, for typed-number questions. */
  answerValue?: number;
  /** For log-distance scoring: within this factor of the answer counts as correct (default 2). */
  logFactor?: number;
  /** Accepted absolute error for typed answers (default 1e-9). */
  tolerance?: number;
  /** MCQ options (already shuffled) and which one is right. */
  options?: string[];
  correctIndex?: number;
  /** For rank answers: response indices in the keyed order (best first). */
  rankKey?: number[];
  /** Labels for two-box answers (range, bid-ask). */
  inputLabels?: [string, string];
  /** For bid-ask: the width that scores zero (usually the full range of outcomes). */
  scoreScale?: number;
  /** Units shown next to typed answers, e.g. "£m". */
  unit?: string;
  /** Worked solution shown on the results page. */
  solution: string;
  /** Generator-specific data so tests can recompute the answer independently. */
  meta: Record<string, unknown>;
};

/** Extra context a generator may use: the format's variant, and the run seed and index (for no-repeat ordering). */
export type GeneratorContext = { variant?: string; seed?: string; index?: number };

export type Generator = (rng: RNG, difficulty: Difficulty, ctx?: GeneratorContext) => Question;

/** A named preset, e.g. Mental Maths "80 in 8". Overrides the drill defaults. */
export type DrillFormat = {
  id: string;
  label: string;
  description?: string;
  timing?: Timing;
  questionCount?: number | "until-time-up";
  difficulty?: Difficulty;
  answerType?: AnswerType;
  scoring?: ScoringRule;
  /** Passed to the generator, e.g. Fermi "given" vs "own" assumptions. */
  variant?: string;
  /** Whether this format can be played ranked (default: drill's `ranked`). */
  ranked?: boolean;
  /**
   * Rough score distribution used for percentiles before real data exists.
   * Labelled "estimated" in the UI.
   */
  baseline?: { mean: number; sd: number };
};

export type DrillAbout = {
  /** What the drill tests. */
  tests: string;
  /** The kinds of assessment where this shows up. Generic: no firm-specific claims. */
  whereYoullMeetIt: string;
  howToImprove: string[];
};

export type DrillConfig = {
  slug: string;
  title: string;
  /** One line for cards. */
  summary: string;
  about: DrillAbout;
  category: DrillCategory;
  skills: SkillTag[];
  timing: Timing;
  questionCount: number | "until-time-up";
  answerType: AnswerType;
  scoring: ScoringRule;
  generator: Generator;
  ranked: boolean;
  defaultDifficulty: Difficulty;
  formats?: DrillFormat[];
  /** Fallback baseline for formats that don't define one. */
  baseline: { mean: number; sd: number };
  /** Set for cognitive games: these run their own component instead of the question runner. */
  game?: GameMeta;
};

export type GameMeta = {
  id: GameId;
  /** How the score reads, e.g. "ms" or "digits". */
  scoreUnit: string;
  /** Short explanation of how the score is worked out. */
  scoreNote: string;
  /** Reaction time: smaller is better, which flips the percentile. */
  lowerIsBetter?: boolean;
};

/** Games don't have questions; this placeholder satisfies the DrillConfig shape. */
export const gameGenerator: Generator = () => {
  throw new Error("Cognitive games have no generated questions.");
};

/** The settings actually used for a run, after applying a format. */
export type ResolvedDrill = {
  config: DrillConfig;
  formatId: string;
  formatLabel: string;
  timing: Timing;
  questionCount: number | "until-time-up";
  difficulty: Difficulty;
  answerType: AnswerType;
  scoring: ScoringRule;
  ranked: boolean;
  variant?: string;
  baseline: { mean: number; sd: number };
};

export const DEFAULT_FORMAT_ID = "standard";

export function resolveDrill(
  config: DrillConfig,
  formatId?: string,
  difficultyOverride?: Difficulty,
): ResolvedDrill {
  const format = config.formats?.find((f) => f.id === formatId) ?? config.formats?.[0];
  const ranked = format?.ranked ?? config.ranked;
  return {
    config,
    formatId: format?.id ?? DEFAULT_FORMAT_ID,
    formatLabel: format?.label ?? "Standard",
    timing: format?.timing ?? config.timing,
    questionCount: format?.questionCount ?? config.questionCount,
    // A format's fixed difficulty wins: ranked results must be comparable.
    difficulty: format?.difficulty ?? difficultyOverride ?? config.defaultDifficulty,
    answerType: format?.answerType ?? config.answerType,
    scoring: format?.scoring ?? config.scoring,
    ranked,
    variant: format?.variant,
    baseline: format?.baseline ?? config.baseline,
  };
}
