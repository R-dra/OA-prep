import { buildOptions } from "../options";
import type { Difficulty, Generator } from "../types";

export type CentreShape = "circle" | "square" | "triangle" | "diamond";
export const SHAPES: CentreShape[] = ["circle", "square", "triangle", "diamond"];

/** Everything needed to draw one panel. */
export type Figure = {
  /** Marker position on the 8-spot ring, clockwise from top-left. */
  marker: number;
  /** Needle angle in degrees, clockwise from 12 o'clock. */
  angle: number;
  /** Number of dots along the bottom. */
  dots: number;
  centre: CentreShape;
  filled: boolean;
};

export type RuleName = "move" | "rotate" | "count" | "fill" | "cycle";

export type FigureRules = {
  move?: number; // ring steps per panel (±1..3)
  rotate?: number; // degrees per panel (±45, ±90, ±135)
  count?: number; // dots per panel (+1, +2, −1)
  fill?: true; // toggles each panel
  cycle?: number; // shape steps per panel (1..3) through SHAPES
};

export const FIGURE_LIMITS: Record<Difficulty, { rules: number; shown: number }> = {
  easy: { rules: 1, shown: 4 },
  medium: { rules: 2, shown: 4 },
  hard: { rules: 3, shown: 4 },
};

export const MAX_DOTS = 8;
const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Panel i (0-based) from the start panel and rules. */
export function panelAt(start: Figure, rules: FigureRules, i: number): Figure {
  return {
    marker: mod(start.marker + (rules.move ?? 0) * i, 8),
    angle: mod(start.angle + (rules.rotate ?? 0) * i, 360),
    dots: start.dots + (rules.count ?? 0) * i,
    centre: SHAPES[mod(SHAPES.indexOf(start.centre) + (rules.cycle ?? 0) * i, SHAPES.length)],
    filled: rules.fill ? (i % 2 === 0 ? start.filled : !start.filled) : start.filled,
  };
}

export const figureKey = (f: Figure) => JSON.stringify([f.marker, f.angle, f.dots, f.centre, f.filled]);
export function parseFigure(key: string): Figure {
  const [marker, angle, dots, centre, filled] = JSON.parse(key);
  return { marker, angle, dots, centre, filled };
}

function describe(rules: FigureRules): string {
  const parts: string[] = [];
  if (rules.move) parts.push(`the small square moves ${Math.abs(rules.move)} place${Math.abs(rules.move) > 1 ? "s" : ""} ${rules.move > 0 ? "clockwise" : "anticlockwise"} round the edge`);
  if (rules.rotate) parts.push(`the needle turns ${Math.abs(rules.rotate)}° ${rules.rotate > 0 ? "clockwise" : "anticlockwise"}`);
  if (rules.count) parts.push(`the number of dots ${rules.count > 0 ? "goes up" : "goes down"} by ${Math.abs(rules.count)}`);
  if (rules.fill) parts.push("the centre shape switches between filled and hollow");
  if (rules.cycle) parts.push(`the centre shape steps ${rules.cycle === 1 ? "" : `${rules.cycle} places `}through circle → square → triangle → diamond`);
  return parts.length === 1 ? `Each panel, ${parts[0]}.` : `Each panel: ${parts.slice(0, -1).join("; ")}; and ${parts.at(-1)}.`;
}

export const figureSeriesGenerator: Generator = (rng, difficulty) => {
  const L = FIGURE_LIMITS[difficulty];
  const names = rng.shuffle<RuleName>(["move", "rotate", "count", "fill", "cycle"]).slice(0, L.rules);
  const rules: FigureRules = {};
  const sign = () => (rng.chance(0.5) ? 1 : -1);
  for (const n of names) {
    if (n === "move") rules.move = sign() * rng.int(1, difficulty === "easy" ? 1 : 3);
    if (n === "rotate") rules.rotate = sign() * rng.pick(difficulty === "easy" ? [90] : [45, 90, 135]);
    if (n === "count") rules.count = rng.pick([1, 1, 2, -1]);
    if (n === "fill") rules.fill = true;
    if (n === "cycle") rules.cycle = rng.int(1, difficulty === "hard" ? 3 : 1);
  }
  const answerIndex = L.shown;
  // Dots must stay within 0..MAX_DOTS across all panels.
  const c = rules.count ?? 0;
  const dotsStart = c > 0 ? rng.int(0, MAX_DOTS - c * answerIndex) : c < 0 ? rng.int(-c * answerIndex, MAX_DOTS) : rng.int(1, 3);
  const start: Figure = {
    marker: rng.int(0, 7),
    angle: rng.pick([0, 45, 90, 135, 180, 225, 270, 315]),
    dots: dotsStart,
    centre: rng.pick(SHAPES),
    filled: rng.chance(0.5),
  };
  const frames = Array.from({ length: L.shown }, (_, i) => panelAt(start, rules, i));
  const answer = panelAt(start, rules, answerIndex);

  // Distractors: get one rule wrong (stalled, overshot or reversed), or change something that should stay fixed.
  const mistakes: Figure[] = [];
  for (const n of names) {
    const r = { ...rules };
    const twice = { ...rules };
    const back = { ...rules };
    if (n === "fill") {
      mistakes.push({ ...answer, filled: !answer.filled });
      continue;
    }
    (r as Record<string, number>)[n] = 0;
    (twice as Record<string, number>)[n] = (rules[n] as number) * 2;
    (back as Record<string, number>)[n] = -(rules[n] as number);
    const stalled = { ...answer, ...pick(panelAt(start, r, answerIndex), n) };
    const prev = { ...answer, ...pick(panelAt(start, rules, answerIndex - 1), n) };
    const over = { ...answer, ...pick(panelAt(start, rules, answerIndex + 1), n) };
    const reversed = { ...answer, ...pick(panelAt(start, back, answerIndex), n) };
    mistakes.push(prev, over, reversed, stalled);
  }
  const fixed = (["move", "rotate", "fill", "cycle"] as RuleName[]).filter((n) => !names.includes(n));
  for (const n of fixed) {
    if (n === "move") mistakes.push({ ...answer, marker: mod(answer.marker + 1, 8) });
    if (n === "rotate") mistakes.push({ ...answer, angle: mod(answer.angle + 90, 360) });
    if (n === "fill") mistakes.push({ ...answer, filled: !answer.filled });
    if (n === "cycle") mistakes.push({ ...answer, centre: SHAPES[mod(SHAPES.indexOf(answer.centre) + 1, 4)] });
  }
  const valid = mistakes.filter((m) => m.dots >= 0 && m.dots <= MAX_DOTS);
  const { options, correctIndex } = buildOptions(
    rng,
    figureKey(answer),
    rng.shuffle(valid.slice(0, 4)).concat(valid.slice(4)).map(figureKey),
    5,
    (k) => figureKey({ ...answer, marker: mod(answer.marker + k + 1, 8), angle: mod(answer.angle + 45 * k, 360) }),
  );
  return {
    prompt: "Which panel comes next in the series?",
    display: { kind: "figures", frames },
    skills: ["pattern-recognition"],
    answerText: figureKey(answer),
    options,
    correctIndex,
    solution: describe(rules),
    meta: { start, rules, answerIndex },
  };
};

function pick(f: Figure, rule: RuleName): Partial<Figure> {
  switch (rule) {
    case "move":
      return { marker: f.marker };
    case "rotate":
      return { angle: f.angle };
    case "count":
      return { dots: f.dots };
    case "cycle":
      return { centre: f.centre };
    case "fill":
      return { filled: f.filled };
  }
}
