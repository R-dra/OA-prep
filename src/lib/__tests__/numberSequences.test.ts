import { describe, expect, it } from "vitest";
import { buildTerms, describeRecurrence, numberSequencesGenerator, SEQUENCE_LIMITS, type SequenceRule } from "../drills/generators/numberSequences";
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
    case "recurrence": {
      // Sliding window over the last three terms, written independently of buildTerms.
      const w = [...r.seeds];
      while (w.length <= i) {
        const n = w.length;
        w.push(r.p * w[n - 1] + r.q * w[n - 2] + r.r * (n >= 3 ? w[n - 3] : 0) + r.c);
      }
      return w[i];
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
    // Puzzle-family questions have their own tests (sequenceFamilies.test.ts).
    const qs = sample(numberSequencesGenerator, d).filter((q) => !("family" in q.meta));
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

  it("Fibonacci-style rules follow their stated recurrences", () => {
    // Hand-worked examples.
    const fib = { rule: "recurrence" as const, kind: "fibonacci" as const, seeds: [1, 1], p: 1, q: 1, r: 0, c: 0 };
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => termAt(fib, i))).toEqual([1, 1, 2, 3, 5, 8, 13]);
    expect(buildTerms(fib, 7)).toEqual([1, 1, 2, 3, 5, 8, 13]);
    const weighted = { ...fib, kind: "weighted" as const, seeds: [1, 2], q: 2 }; // previous + 2 × the one before
    expect(buildTerms(weighted, 6)).toEqual([1, 2, 4, 8, 16, 32]);
    const plus = { ...fib, kind: "fibonacci-plus" as const, seeds: [2, 3], c: 1 };
    expect(buildTerms(plus, 6)).toEqual([2, 3, 6, 10, 17, 28]);
    const trib = { ...fib, kind: "tribonacci" as const, seeds: [0, 1, 1], r: 1 };
    expect(buildTerms(trib, 7)).toEqual([0, 1, 1, 2, 4, 7, 13]);
    expect(describeRecurrence(weighted)).toBe("Each term is the previous term + 2 × the one before that.");
  });

  it("every Fibonacci variant shows up, at the right difficulties", () => {
    for (const d of DIFFICULTIES) {
      const kinds = new Set(
        sample(numberSequencesGenerator, d, 1500)
          .filter((q) => !("family" in q.meta))
          .map((q) => q.meta as SequenceRule)
          .filter((m) => m.rule === "recurrence")
          .map((m) => (m as Extract<SequenceRule, { rule: "recurrence" }>).kind),
      );
      expect([...kinds].sort()).toEqual([...SEQUENCE_LIMITS[d].recurrences].sort());
    }
  });
});
