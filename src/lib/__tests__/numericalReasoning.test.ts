import { describe, expect, it } from "vitest";
import { NR_LIMITS, numericalReasoningGenerator, type NrKind } from "../drills/generators/numericalReasoning";
import { THEMES } from "../drills/generators/tables";
import { DIFFICULTIES, type DataTable } from "../drills/types";
import { checkMcqShape, sample } from "./helpers";

type M = { kind: NrKind; table: DataTable; r: number; c1?: number; c2?: number; c?: number; r2?: number; g?: number; periods?: number };

function independent(m: M): number {
  const t = m.table;
  const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
  switch (m.kind) {
    case "pct-change":
      return (100 * (t.values[m.r][m.c2!] - t.values[m.r][m.c1!])) / t.values[m.r][m.c1!];
    case "share":
      return (100 * t.values[m.r][m.c!]) / sum(t.values.map((row) => row[m.c!]));
    case "ratio":
      return sum(t.values[m.r]) / sum(t.values[m.r2!]);
    case "average":
      return sum(t.values[m.r]) / t.cols.length;
    case "projection": {
      let v = t.values[m.r][t.cols.length - 1];
      for (let i = 0; i < m.periods!; i++) v += (v * m.g!) / 100;
      return v;
    }
  }
}

const places = (k: NrKind) => (k === "ratio" ? 2 : 1);
const num = (s: string) => Number(s.replace(/[%£,]/g, ""));

describe("Numerical Reasoning generator", () => {
  for (const d of DIFFICULTIES) {
    const qs = sample(numericalReasoningGenerator, d);
    it(`${d}: stated answer equals the independent calculation`, () => {
      for (const q of qs) {
        const m = q.meta as M;
        expect(q.answerValue!).toBeCloseTo(independent(m), 9);
        expect(num(q.answerText)).toBeCloseTo(independent(m), places(m.kind) - 1);
      }
    });
    it(`${d}: exactly one option is correct and none repeat`, () => {
      for (const q of qs) {
        checkMcqShape(q);
        const m = q.meta as M;
        // Within half a unit of the last shown digit (allowing for float rounding at .5).
        const tol = 0.5 * 10 ** -places(m.kind) + 1e-9;
        expect(q.options!.filter((o) => Math.abs(num(o) - independent(m)) <= tol), q.prompt).toHaveLength(1);
      }
    });
    it(`${d}: table size, kinds and values stay within limits`, () => {
      const L = NR_LIMITS[d];
      for (const q of qs) {
        const m = q.meta as M;
        expect(L.kinds).toContain(m.kind);
        expect(m.table.rows).toHaveLength(L.rows);
        const theme = THEMES.find((th) => th.title === m.table.title)!;
        for (const v of m.table.values.flat()) {
          expect(v).toBeGreaterThanOrEqual(theme.range[0]);
          expect(v).toBeLessThanOrEqual(theme.range[1]);
        }
      }
    });
  }
});
