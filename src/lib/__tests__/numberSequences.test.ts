import { describe, expect, it } from "vitest";
import { numberSequencesGenerator, SEQUENCE_LIMITS, type SequenceRule } from "../drills/generators/numberSequences";
import { DIFFICULTIES } from "../drills/types";
import { checkMcqShape, sample } from "./helpers";

/** Closed-form (where one exists) term i, written separately from the generator's loop. */
function termAt(r: SequenceRule, i: number): number {
  switch (r.rule) {
    case "arithmetic":
      return r.start + r.step * i;
    case "geometric":
      return r.start * Math.pow(r.ratio, i);
    case "quadratic":
      return r.start + r.firstDiff * i + (r.secondDiff * i * (i - 1)) / 2;
    case "interleaved":
      return i % 2 === 0 ? r.a0 + r.da * (i / 2) : r.b0 + r.db * Math.floor(i / 2);
    case "squares":
      return Math.pow(i + r.shift, 2) + r.offset;
    case "cubes":
      return Math.pow(i + r.shift, 3) + r.offset;
    case "fibonacci": {
      let [x, y] = [r.t0, r.t1];
      for (let k = 0; k < i; k++) [x, y] = [y, x + y];
      return x;
    }
    case "alt-ops": {
      // Two steps (add then multiply) map t → (t + add) · times.
      const pairs = Math.floor(i / 2);
      let t = r.start;
      for (let k = 0; k < pairs; k++) t = (t + r.add) * r.times;
      return i % 2 === 1 ? t + r.add : t;
    }
  }
}

describe("Number Sequences generator", () => {
  for (const d of DIFFICULTIES) {
    const qs = sample(numberSequencesGenerator, d);
    const L = SEQUENCE_LIMITS[d];

    it(`${d}: stated answer equals the independently computed term`, () => {
      for (const q of qs) {
        const m = q.meta as SequenceRule & { missingIndex: number; length: number };
        expect(q.answerValue).toBe(termAt(m, m.missingIndex));
        expect(q.answerText).toBe(String(termAt(m, m.missingIndex)));
        // Shown terms also follow the rule.
        if (q.display.kind !== "sequence") throw new Error("expected sequence display");
        q.display.terms.forEach((t, i) => {
          if (i === m.missingIndex) expect(t).toBeNull();
          else expect(t).toBe(termAt(m, i));
        });
      }
    });

    it(`${d}: exactly one option is correct and none repeat`, () => {
      for (const q of qs) {
        checkMcqShape(q);
        const m = q.meta as SequenceRule & { missingIndex: number };
        const expected = termAt(m, m.missingIndex);
        expect(q.options!.filter((o) => Number(o) === expected)).toHaveLength(1);
      }
    });

    it(`${d}: rules, length and term range stay within limits`, () => {
      for (const q of qs) {
        const m = q.meta as SequenceRule & { missingIndex: number; length: number };
        expect(L.rules).toContain(m.rule);
        expect(m.length).toBe(L.length);
        for (let i = 0; i < m.length; i++) expect(Math.abs(termAt(m, i))).toBeLessThanOrEqual(L.maxAbs);
        if (L.missingMiddleChance === 0) expect(m.missingIndex).toBe(m.length - 1);
        expect(m.missingIndex).toBeGreaterThanOrEqual(2);
      }
    });
  }
});
