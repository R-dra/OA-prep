import { fmt, fmtCompact, fmtInt } from "../../format";
import type { Difficulty, Generator } from "../types";

export type IntervalKind = "product" | "power" | "sqrt" | "compound" | "division";

export const INTERVAL_LIMITS: Record<Difficulty, { kinds: IntervalKind[]; maxPowerValue: number }> = {
  easy: { kinds: ["product", "sqrt", "division"], maxPowerValue: 1e6 },
  medium: { kinds: ["product", "power", "sqrt", "compound", "division"], maxPowerValue: 1e9 },
  hard: { kinds: ["product", "power", "compound", "division"], maxPowerValue: 1e12 },
};

const show = (x: number) => (Math.abs(x) >= 1e5 ? fmtCompact(x) : Math.abs(x) >= 100 ? fmtInt(x) : fmt(x, 2));

export const intervalsGenerator: Generator = (rng, difficulty) => {
  const L = INTERVAL_LIMITS[difficulty];
  const kind = rng.pick(L.kinds);
  let expression = "";
  let answer = 0;
  let hint = "";
  let meta: Record<string, unknown> = { kind };
  switch (kind) {
    case "product": {
      const a = rng.int(12, 99);
      const b = rng.int(difficulty === "easy" ? 12 : 120, difficulty === "easy" ? 99 : 999);
      const c = rng.int(11, difficulty === "hard" ? 99 : 29);
      expression = `${a} × ${b} × ${c}`;
      answer = a * b * c;
      hint = `Round each factor: about ${Math.round(a / 10) * 10} × ${Math.round(b / 10) * 10} × ${Math.round(c / 10) * 10}.`;
      meta = { kind, a, b, c };
      break;
    }
    case "power": {
      const base = rng.int(2, 9);
      const maxExp = Math.floor(Math.log(L.maxPowerValue) / Math.log(base));
      const exp = rng.int(Math.max(4, maxExp - 6), maxExp);
      expression = `${base}^${exp}`;
      answer = base ** exp;
      hint = `log₁₀ ${base} ≈ ${fmt(Math.log10(base), 3)}, so ${base}^${exp} ≈ 10^${fmt(exp * Math.log10(base), 2)}.`;
      meta = { kind, base, exp };
      break;
    }
    case "sqrt": {
      let n: number;
      do n = rng.int(1000, difficulty === "easy" ? 9999 : 999999);
      while (Number.isInteger(Math.sqrt(n)));
      expression = `√${fmtInt(n)}`;
      answer = Math.sqrt(n);
      hint = `Bracket it between squares: ${Math.floor(answer)}² = ${fmtInt(Math.floor(answer) ** 2)} and ${Math.ceil(answer)}² = ${fmtInt(Math.ceil(answer) ** 2)}.`;
      meta = { kind, n };
      break;
    }
    case "compound": {
      const p = rng.int(1, 9) * 1000;
      const r = rng.int(3, 12);
      const n = rng.int(5, difficulty === "hard" ? 40 : 25);
      expression = `£${fmtInt(p)} at ${r}% a year for ${n} years`;
      answer = p * (1 + r / 100) ** n;
      hint = `Rule of 72: money doubles about every ${fmt(72 / r, 1)} years, so ${fmt(n / (72 / r), 1)} doublings.`;
      meta = { kind, p, r, n };
      break;
    }
    case "division": {
      const a = rng.int(100000, difficulty === "hard" ? 99999999 : 9999999);
      const b = rng.int(13, 999);
      expression = `${fmtInt(a)} ÷ ${b}`;
      answer = a / b;
      hint = `Round to ${fmtCompact(Number(a.toPrecision(2)))} ÷ ${Number(b.toPrecision(2))}.`;
      meta = { kind, a, b };
      break;
    }
  }
  return {
    prompt: `Give a 90% confidence range for ${expression}.`,
    display: { kind: "expression", expression },
    skills: ["estimation"],
    answerText: show(answer),
    answerValue: answer,
    inputLabels: ["Low", "High"],
    solution: `The value is ${show(answer)}. ${hint} A good range holds the answer and keeps low ÷ high close to 1.`,
    meta,
  };
};
