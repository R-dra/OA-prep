import type { RNG } from "../../rng";
import { fmt } from "../../format";
import { buildOptions, nearMiss } from "../options";
import type { Difficulty, Generator, SkillTag } from "../types";

export type MentalOp = "add" | "sub" | "mul" | "div" | "pct" | "dec-add" | "dec-mul";

/** Operand ranges per difficulty. Tests check generated operands stay inside these. */
export const MENTAL_LIMITS = {
  easy: {
    ops: ["add", "sub", "mul", "div"] as MentalOp[],
    add: { a: [2, 99], b: [2, 99] },
    sub: { a: [10, 99], b: [1, 99] },
    mul: { a: [2, 12], b: [2, 12] },
    div: { divisor: [2, 12], quotient: [2, 12] },
  },
  medium: {
    ops: ["add", "sub", "mul", "div", "pct", "dec-add"] as MentalOp[],
    add: { a: [10, 999], b: [10, 999] },
    sub: { a: [100, 999], b: [10, 999] },
    mul: { a: [11, 99], b: [2, 9] },
    div: { divisor: [2, 12], quotient: [11, 99] },
    pct: { percents: [5, 10, 15, 20, 25, 50, 75], base: [20, 1000] },
    decAdd: { tenths: [1, 999] },
  },
  hard: {
    ops: ["add", "sub", "mul", "div", "pct", "dec-mul"] as MentalOp[],
    add: { a: [100, 9999], b: [100, 9999] },
    sub: { a: [1000, 9999], b: [100, 9999] },
    mul: { a: [11, 99], b: [11, 99] },
    div: { divisor: [11, 25], quotient: [11, 99] },
    pct: { percents: [2.5, 12.5, 15, 35, 45, 120], base: [20, 4000] },
    decMul: { tenths: [11, 99], int: [2, 12] },
  },
} as const;

const range = (r: readonly [number, number] | readonly number[], rng: RNG) => rng.int(r[0], r[1]);

/** The reference computation. Tests compare against their own, separate arithmetic. */
export function computeMental(op: MentalOp, a: number, b: number): number {
  switch (op) {
    case "add":
    case "dec-add":
      return Number((a + b).toFixed(4));
    case "sub":
      return a - b;
    case "mul":
    case "dec-mul":
      return Number((a * b).toFixed(4));
    case "div":
      return a / b;
    case "pct":
      return Number(((a * b) / 100).toFixed(4));
  }
}

const SYMBOL: Record<MentalOp, string> = {
  add: "+",
  "dec-add": "+",
  sub: "−",
  mul: "×",
  "dec-mul": "×",
  div: "÷",
  pct: "% of",
};

const SKILLS: Record<MentalOp, SkillTag[]> = {
  add: ["addition"],
  sub: ["subtraction"],
  mul: ["multiplication"],
  div: ["division"],
  pct: ["percentages"],
  "dec-add": ["decimals", "addition"],
  "dec-mul": ["decimals", "multiplication"],
};

function pickOperands(rng: RNG, difficulty: Difficulty, op: MentalOp): [number, number] {
  const L = MENTAL_LIMITS[difficulty] as Record<string, unknown>;
  switch (op) {
    case "add": {
      const l = L.add as { a: number[]; b: number[] };
      return [range(l.a, rng), range(l.b, rng)];
    }
    case "sub": {
      const l = L.sub as { a: number[]; b: number[] };
      const a = range(l.a, rng);
      // Keep answers non-negative: b ≤ a.
      const b = rng.int(l.b[0], Math.min(l.b[1], a));
      return [a, b];
    }
    case "mul": {
      const l = L.mul as { a: number[]; b: number[] };
      return [range(l.a, rng), range(l.b, rng)];
    }
    case "div": {
      const l = L.div as { divisor: number[]; quotient: number[] };
      const d = range(l.divisor, rng);
      const q = range(l.quotient, rng);
      return [d * q, d];
    }
    case "pct": {
      const l = L.pct as { percents: number[]; base: number[] };
      const p = rng.pick(l.percents);
      // Choose a base that makes the answer a whole number.
      const tenths = Math.round(p * 10);
      const step = 1000 / gcdInt(tenths, 1000);
      const kMin = Math.ceil(l.base[0] / step);
      const kMax = Math.floor(l.base[1] / step);
      return [p, step * rng.int(kMin, kMax)];
    }
    case "dec-add": {
      const l = L.decAdd as { tenths: number[] };
      return [range(l.tenths, rng) / 10, range(l.tenths, rng) / 10];
    }
    case "dec-mul": {
      const l = L.decMul as { tenths: number[]; int: number[] };
      return [range(l.tenths, rng) / 10, range(l.int, rng)];
    }
  }
}

function gcdInt(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** Distractors modelled on common slips, most plausible first. */
function mistakes(op: MentalOp, a: number, b: number, ans: number): number[] {
  switch (op) {
    case "add":
      return [ans + 10, ans - 10, ans + 1, ans - 1, Math.abs(a - b), ans + 100];
    case "sub":
      return [ans + 10, ans - 10, ans + 1, ans - 1, a + b, b - a];
    case "mul":
      return [ans + a, ans - a, ans + b, ans - b, ans + 10, ans - 10, a + b];
    case "div":
      return [ans + 1, ans - 1, ans + 10, ans - 10, ans * 10, a - b];
    case "pct":
      return [ans * 10, ans / 10, (b * (100 - a)) / 100, ans + 1, ans - 1, ans + b / 100];
    case "dec-add":
      return [ans + 1, ans - 1, ans + 0.1, ans - 0.1, ans * 10, ans / 10];
    case "dec-mul":
      return [ans * 10, ans / 10, ans + b / 10, ans - b / 10, ans + 1, ans - 1];
  }
}

function solution(op: MentalOp, a: number, b: number, ans: number): string {
  switch (op) {
    case "add":
      if (b % 10 === 0 || b < 10) return `${a} + ${b} = ${ans}.`;
      return `${a} + ${b}: add ${b - (b % 10)} to get ${a + b - (b % 10)}, then add ${b % 10} → ${ans}.`;
    case "sub":
      if (b % 10 === 0 || b < 10) return `${a} − ${b} = ${ans}.`;
      return `${a} − ${b}: subtract ${b - (b % 10)} to get ${a - b + (b % 10)}, then subtract ${b % 10} → ${ans}.`;
    case "mul": {
      if (b < 10) return `${a} × ${b} = ${a - (a % 10)}×${b} + ${a % 10}×${b} = ${(a - (a % 10)) * b} + ${(a % 10) * b} = ${ans}.`;
      const tens = b - (b % 10);
      return `${a} × ${b} = ${a}×${tens} + ${a}×${b % 10} = ${a * tens} + ${a * (b % 10)} = ${ans}.`;
    }
    case "div":
      return `${a} ÷ ${b} = ${ans}, because ${b} × ${ans} = ${a}.`;
    case "pct":
      return `${fmt(a)}% of ${b} = ${b} × ${fmt(a)} ÷ 100 = ${fmt(ans)}. Tip: 10% of ${b} is ${fmt(b / 10)}; scale from there.`;
    case "dec-add":
      return `Line up the decimal points: ${fmt(a)} + ${fmt(b)} = ${fmt(ans)}.`;
    case "dec-mul":
      return `${fmt(a)} × ${b} = (${Math.round(a * 10)} × ${b}) ÷ 10 = ${Math.round(a * 10) * b} ÷ 10 = ${fmt(ans)}.`;
  }
}

export const mentalMathsGenerator: Generator = (rng, difficulty) => {
  const op = rng.pick(MENTAL_LIMITS[difficulty].ops);
  const [a, b] = pickOperands(rng, difficulty, op);
  const ans = computeMental(op, a, b);
  const expression = op === "pct" ? `${fmt(a)}% of ${b}` : `${fmt(a)} ${SYMBOL[op]} ${fmt(b)}`;
  const step = op === "dec-add" || op === "dec-mul" ? 0.1 : 1;
  const { options, correctIndex } = buildOptions(
    rng,
    fmt(ans),
    mistakes(op, a, b, ans).map((x) => fmt(x)),
    5,
    (k) => fmt(nearMiss(ans, step)(k)),
  );
  return {
    prompt: `${expression} = ?`,
    display: { kind: "expression", expression },
    skills: SKILLS[op],
    answerText: fmt(ans),
    answerValue: ans,
    tolerance: 1e-6,
    options,
    correctIndex,
    solution: solution(op, a, b, ans),
    meta: { op, a, b },
  };
};
