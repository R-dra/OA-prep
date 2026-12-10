import { describe, expect, it } from "vitest";
import { dataStatementsGenerator, DS_LIMITS, TFC_OPTIONS, type StatementKind, type Verdict } from "../drills/generators/dataStatements";
import { DIFFICULTIES, type DataTable } from "../drills/types";
import { sample } from "./helpers";

type M = { kind: StatementKind; table: DataTable; r: number; a?: number; b?: number; c?: number; c1?: number; c2?: number; p?: number; threshold?: number };

function independentVerdict(m: M): Verdict {
  const v = m.table.values;
  switch (m.kind) {
    case "compare-cell":
      return v[m.a!][m.c!] > v[m.b!][m.c!] ? "True" : "False";
    case "total-exceeds":
      return v[m.r].reduce((a, b) => a + b, 0) > m.threshold! ? "True" : "False";
    case "rose-every-period": {
      for (let j = 1; j < v[m.r].length; j++) if (v[m.r][j] <= v[m.r][j - 1]) return "False";
      return "True";
    }
    case "highest-in-col": {
      const col = v.map((row) => row[m.c!]);
      const others = col.filter((_, i) => i !== m.r);
      return others.every((x) => col[m.r] > x) ? "True" : "False";
    }
    case "pct-claim": {
      const [x, y] = [v[m.r][m.c1!], v[m.r][m.c2!]];
      return 100 * (y - x) > m.p! * x ? "True" : "False";
    }
    case "outside-period":
    case "missing-fact":
      return "Cannot say";
  }
}

describe("Data Statements generator", () => {
  for (const d of DIFFICULTIES) {
    const qs = sample(dataStatementsGenerator, d);
    it(`${d}: verdict matches an independent check of the table`, () => {
      for (const q of qs) expect(q.answerText, q.prompt).toBe(independentVerdict(q.meta as M));
    });
    it(`${d}: exactly one option is correct, options are True/False/Cannot say`, () => {
      for (const q of qs) {
        expect(q.options).toEqual([...TFC_OPTIONS]);
        expect(q.options![q.correctIndex!]).toBe(independentVerdict(q.meta as M));
      }
    });
    it(`${d}: kinds and table size stay within limits, verdicts are balanced`, () => {
      const L = DS_LIMITS[d];
      for (const q of qs) {
        const m = q.meta as M;
        expect(L.kinds).toContain(m.kind);
        expect(m.table.rows).toHaveLength(L.rows);
      }
      for (const verdict of TFC_OPTIONS) {
        const share = qs.filter((q) => q.answerText === verdict).length / qs.length;
        expect(share, verdict).toBeGreaterThan(0.2);
      }
    });
  }
});
