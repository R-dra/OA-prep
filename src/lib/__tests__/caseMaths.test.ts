import { describe, expect, it } from "vitest";
import { CASE_LIMITS, caseMathsGenerator, type CaseKind } from "../drills/generators/caseMaths";
import { DIFFICULTIES } from "../drills/types";
import { checkMcqShape, sample } from "./helpers";

type M = { kind: CaseKind } & Record<string, number>;

function independent(m: M): number {
  switch (m.kind) {
    case "breakeven":
      return m.fixed / (m.price - m.variable);
    case "cagr":
      return 100 * (Math.pow(m.end / m.start, 1 / m.years) - 1);
    case "market-size":
      return (m.pop * m.share * m.perYear * m.price) / 100;
    case "margin":
      return (100 * (m.revenue - m.costs)) / m.revenue;
    case "payback":
      return m.invest / m.saving;
  }
}
const num = (s: string) => Number(s.replace(/[^0-9.\-]/g, ""));

describe("Case Maths generator", () => {
  for (const d of DIFFICULTIES) {
    const qs = sample(caseMathsGenerator, d);
    it(`${d}: stated answer equals the independent formula`, () => {
      for (const q of qs) expect(q.answerValue!, q.prompt).toBeCloseTo(independent(q.meta as M), 6);
    });
    it(`${d}: exactly one option is correct and none repeat`, () => {
      for (const q of qs) {
        checkMcqShape(q);
        const truth = independent(q.meta as M);
        expect(q.options!.filter((o) => Math.abs(num(o) - truth) < 0.05), q.prompt).toHaveLength(1);
      }
    });
    it(`${d}: kinds stay within limits and breakeven/CAGR answers are whole`, () => {
      for (const q of qs) {
        const m = q.meta as M;
        expect(CASE_LIMITS[d].kinds).toContain(m.kind);
        if (m.kind === "breakeven") expect(Number.isInteger(independent(m))).toBe(true);
        if (m.kind === "cagr") expect(Number.isInteger(m.end)).toBe(true);
      }
    });
  }
});
