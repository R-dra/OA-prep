import { describe, expect, it } from "vitest";
import { mentalMathsGenerator, MENTAL_LIMITS, type MentalOp } from "../drills/generators/mentalMaths";
import { DIFFICULTIES } from "../drills/types";
import { checkMcqShape, sample } from "./helpers";

/** Independent check in integer hundredths, to avoid sharing float code with the generator. */
function independent(op: MentalOp, a: number, b: number): number {
  const A = Math.round(a * 100);
  const B = Math.round(b * 100);
  switch (op) {
    case "add":
    case "dec-add":
      return (A + B) / 100;
    case "sub":
      return (A - B) / 100;
    case "mul":
    case "dec-mul":
      return (A * B) / 10000;
    case "div":
      return A / B;
    case "pct":
      return (A * B) / 1000000;
  }
}

const within = (x: number, [lo, hi]: readonly number[]) => x >= lo && x <= hi;

describe("Mental Maths generator", () => {
  for (const d of DIFFICULTIES) {
    const qs = sample(mentalMathsGenerator, d);

    it(`${d}: stated answer equals the independently computed answer`, () => {
      for (const q of qs) {
        const { op, a, b } = q.meta as { op: MentalOp; a: number; b: number };
        const expected = independent(op, a, b);
        expect(q.answerValue).toBeCloseTo(expected, 9);
        expect(Number(q.answerText)).toBeCloseTo(expected, 9);
      }
    });

    it(`${d}: exactly one option is correct and none repeat`, () => {
      for (const q of qs) {
        checkMcqShape(q);
        const { op, a, b } = q.meta as { op: MentalOp; a: number; b: number };
        const expected = independent(op, a, b);
        const correct = q.options!.filter((o) => Math.abs(Number(o) - expected) < 1e-9);
        expect(correct).toHaveLength(1);
      }
    });

    it(`${d}: operands stay within the difficulty limits`, () => {
      const L = MENTAL_LIMITS[d] as unknown as Record<string, Record<string, readonly number[]>> & { ops: readonly string[] };
      for (const q of qs) {
        const { op, a, b } = q.meta as { op: MentalOp; a: number; b: number };
        expect(L.ops).toContain(op);
        switch (op) {
          case "add":
            expect(within(a, L.add.a) && within(b, L.add.b)).toBe(true);
            break;
          case "sub":
            expect(within(a, L.sub.a) && within(b, L.sub.b)).toBe(true);
            expect(a - b).toBeGreaterThanOrEqual(0);
            break;
          case "mul":
            expect(within(a, L.mul.a) && within(b, L.mul.b)).toBe(true);
            break;
          case "div":
            expect(a % b).toBe(0);
            expect(within(b, L.div.divisor) && within(a / b, L.div.quotient)).toBe(true);
            break;
          case "pct":
            expect(L.pct.percents).toContain(a);
            expect(within(b, L.pct.base)).toBe(true);
            expect(Number.isInteger(independent(op, a, b))).toBe(true);
            break;
          case "dec-add":
            expect(within(Math.round(a * 10), L.decAdd.tenths) && within(Math.round(b * 10), L.decAdd.tenths)).toBe(true);
            break;
          case "dec-mul":
            expect(within(Math.round(a * 10), L.decMul.tenths) && within(b, L.decMul.int)).toBe(true);
            break;
        }
      }
    });
  }

  it("easy uses at most 2-digit operands, hard reaches 4 digits", () => {
    const easy = sample(mentalMathsGenerator, "easy");
    for (const q of easy) {
      const { a, b } = q.meta as { a: number; b: number };
      expect(String(Math.abs(b)).length).toBeLessThanOrEqual(3); // dividends up to 144
      expect(Math.abs(a)).toBeLessThanOrEqual(144);
    }
    const hard = sample(mentalMathsGenerator, "hard");
    expect(hard.some((q) => (q.meta as { a: number }).a >= 1000)).toBe(true);
  });

  it("is reproducible from its seed", () => {
    expect(sample(mentalMathsGenerator, "medium", 20)).toEqual(sample(mentalMathsGenerator, "medium", 20));
  });
});
