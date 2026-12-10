import { describe, expect, it } from "vitest";
import { fastFractionsGenerator, FRACTION_DP, FRACTION_LIMITS } from "../drills/generators/fastFractions";
import { DIFFICULTIES } from "../drills/types";
import { checkMcqShape, sample } from "./helpers";

/** Long division to FRACTION_DP places with round-half-up, in integers only. */
function longDivision(n: number, d: number): string {
  const scale = 10 ** (FRACTION_DP + 1);
  const q = Math.floor((n * scale) / d); // one extra digit
  const rounded = Math.floor((q + 5) / 10);
  const s = String(rounded).padStart(FRACTION_DP + 1, "0");
  const int = s.slice(0, -FRACTION_DP);
  const dec = s.slice(-FRACTION_DP).replace(/0+$/, "");
  return dec ? `${int}.${dec}` : int;
}

describe("Fast Fractions generator", () => {
  for (const d of DIFFICULTIES) {
    const qs = sample(fastFractionsGenerator, d);
    it(`${d}: answer equals integer long division`, () => {
      for (const q of qs) {
        const { n, d: den } = q.meta as { n: number; d: number };
        expect(q.answerText).toBe(longDivision(n, den));
      }
    });
    it(`${d}: exactly one option is correct and none repeat`, () => {
      for (const q of qs) {
        checkMcqShape(q);
        const { n, d: den } = q.meta as { n: number; d: number };
        expect(q.options!.filter((o) => o === longDivision(n, den))).toHaveLength(1);
      }
    });
    it(`${d}: denominators and numerators stay within limits`, () => {
      const L = FRACTION_LIMITS[d];
      for (const q of qs) {
        const { n, d: den } = q.meta as { n: number; d: number };
        expect(L.denominators).toContain(den);
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThan(den * L.maxNumeratorFactor);
      }
    });
  }
});
