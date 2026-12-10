import { describe, expect, it } from "vitest";
import { CARD_TARGETS, isProbabilityKind, PROBABILITY_LIMITS, probabilityGenerator, type ProbKind } from "../drills/generators/probability";
import { DIFFICULTIES } from "../drills/types";
import { checkMcqShape, sample } from "./helpers";

type Ratio = { num: number; den: number };

/** Every ordered tuple of `n` rolls of a `sides`-sided die. */
function rolls(n: number, sides = 6): number[][] {
  let out: number[][] = [[]];
  for (let i = 0; i < n; i++) out = out.flatMap((t) => Array.from({ length: sides }, (_, f) => [...t, f + 1]));
  return out;
}
const count = <T,>(xs: T[], p: (x: T) => boolean) => xs.filter(p).length;

/** Brute-force enumeration, independent of the generator's formulas. */
function bruteForce(meta: Record<string, unknown>): Ratio {
  const kind = meta.kind as ProbKind;
  switch (kind) {
    case "dice-sum-eq": {
      const all = rolls(2);
      return { num: count(all, (r) => r[0] + r[1] === meta.target), den: all.length };
    }
    case "dice-sum-ge": {
      const all = rolls(2);
      return { num: count(all, (r) => r[0] + r[1] >= (meta.target as number)), den: all.length };
    }
    case "at-least-one-six": {
      const all = rolls(meta.rolls as number);
      return { num: count(all, (r) => r.includes(6)), den: all.length };
    }
    case "coins-exact": {
      const all = rolls(meta.n as number, 2); // 1 = tails, 2 = heads
      return { num: count(all, (r) => count(r, (x) => x === 2) === meta.k), den: all.length };
    }
    case "urn-same-colour": {
      const balls = [...Array(meta.red as number).fill("r"), ...Array(meta.blue as number).fill("b")];
      let num = 0;
      let den = 0;
      for (let i = 0; i < balls.length; i++)
        for (let j = 0; j < balls.length; j++) {
          if (i === j) continue;
          den++;
          if (balls[i] === balls[j]) num++;
        }
      return { num, den };
    }
    case "cards-both": {
      const deck: { rank: number; suit: number }[] = [];
      for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ rank: r, suit: s });
      const target = meta.target as keyof typeof CARD_TARGETS;
      const hit = (c: { rank: number; suit: number }) =>
        target === "hearts" ? c.suit === 0 : target === "aces" ? c.rank === 1 : target === "red" ? c.suit < 2 : c.rank >= 11;
      let num = 0;
      let den = 0;
      for (let i = 0; i < 52; i++)
        for (let j = 0; j < 52; j++) {
          if (i === j) continue;
          den++;
          if (hit(deck[i]) && hit(deck[j])) num++;
        }
      return { num, den };
    }
    case "three-dice-sum": {
      const all = rolls(3);
      return { num: count(all, (r) => r[0] + r[1] + r[2] === meta.target), den: all.length };
    }
    case "cond-coins": {
      const given = rolls(meta.n as number, 2).filter((r) => r.includes(2));
      return { num: count(given, (r) => count(r, (x) => x === 2) === meta.m), den: given.length };
    }
    case "cond-dice": {
      const given = rolls(2).filter((r) => r[0] + r[1] >= (meta.s as number));
      return { num: count(given, (r) => r.includes(6)), den: given.length };
    }
    case "ev-max": {
      const all = rolls(2, meta.n as number);
      return { num: all.reduce((s, r) => s + Math.max(r[0], r[1]), 0), den: all.length };
    }
    case "ev-wait": {
      // E = Σ_{t≥1} P(T ≥ t) = Σ q^{t-1}; sum the series exactly as a ratio via 1/(1−q).
      const n = meta.n as number;
      const fails = count(rolls(1, n), (r) => r[0] < (meta.k as number));
      return { num: n, den: n - fails };
    }
  }
}

const parse = (s: string): Ratio => {
  const [a, b] = s.split("/");
  return { num: Number(a), den: b === undefined ? 1 : Number(b) };
};
const same = (a: Ratio, b: Ratio) => a.num * b.den === b.num * a.den;

describe("Probability generator", () => {
  for (const d of DIFFICULTIES) {
    const qs = sample(probabilityGenerator, d);

    it(`${d}: stated answer equals brute-force enumeration`, () => {
      for (const q of qs) expect(same(parse(q.answerText), bruteForce(q.meta)), q.prompt).toBe(true);
    });

    it(`${d}: exactly one option is correct and none repeat`, () => {
      for (const q of qs) {
        checkMcqShape(q);
        const truth = bruteForce(q.meta);
        expect(q.options!.filter((o) => same(parse(o), truth)), q.prompt).toHaveLength(1);
        // Options are written in lowest terms, so equal values can't hide as different strings.
        for (const o of q.options!) {
          const { num, den } = parse(o);
          let [x, y] = [num, den];
          while (y) [x, y] = [y, x % y];
          expect(x === 1 || num === 0).toBe(true);
          if (isProbabilityKind(q.meta.kind as ProbKind)) expect(num).toBeLessThanOrEqual(den);
        }
      }
    });

    it(`${d}: only uses the kinds and sizes allowed at this difficulty`, () => {
      const L = PROBABILITY_LIMITS[d];
      for (const q of qs) {
        const m = q.meta as { kind: ProbKind; n?: number; rolls?: number };
        expect(L.kinds).toContain(m.kind);
        if (m.kind === "coins-exact") expect(m.n!).toBeLessThanOrEqual(L.maxCoins);
        if (m.kind === "at-least-one-six") expect(m.rolls!).toBeLessThanOrEqual(L.maxRolls);
      }
    });
  }
});
