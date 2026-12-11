import { describe, expect, it } from "vitest";
import { FAMILY_LIMITS, familyQuestion, type FamilyName, type FamilyParams, type Sub } from "../drills/generators/sequenceFamilies";
import { numberSequencesGenerator } from "../drills/generators/numberSequences";
import { gcd } from "../fraction";
import { questionRng } from "../rng";

const N = 120;
const num = (s: string) => {
  const [a, b] = s.split("/").map(Number);
  return b === undefined ? a : a / b;
};
const close = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
const fv = (f: { n: number; d: number }) => f.n / f.d;

/** Term i, worked out in plain floating point (closed forms where they exist), separately from the generator. */
function termAt(p: FamilyParams, i: number): number {
  switch (p.family) {
    case "polynomial": {
      if (p.kind === "cubic") return (p.c3 ?? 0) * i ** 3 + (p.c2 ?? 0) * i ** 2 + (p.c1 ?? 0) * i + p.start;
      let x = p.start;
      for (let k = 1; k <= i; k++) {
        const j = k - 1 + p.shift;
        x += (p.kind === "square-diffs" ? j * j : (j * (j + 1)) / 2) + p.offset;
      }
      return x;
    }
    case "op-cycle": {
      let x = p.start;
      for (let k = 0; k < i; k++) {
        const o = p.ops[k % p.ops.length];
        x = o.kind === "×" ? x * o.k : o.kind === "÷" ? x / o.k : o.kind === "+" ? x + o.k : x - o.k;
      }
      return x;
    }
    case "drifting": {
      let x = fv(p.start);
      for (let k = 0; k < i; k++) x = (fv(p.m0) + k * fv(p.dm)) * x + p.c0 + k * p.dc;
      return x;
    }
    case "interleaved": {
      const strand = (s: Sub, k: number) =>
        s.kind === "arith"
          ? s.start + k * s.step
          : s.kind === "growing"
            ? s.start + k * s.firstGap + (s.gapStep * k * (k - 1)) / 2
            : (s.n0 + k * s.dn) / (s.d0 + k * s.dd);
      return i % 2 === 0 ? strand(p.a, i / 2) : strand(p.b, (i - 1) / 2);
    }
    case "linear": {
      const xs = p.opening ? [fv(p.opening), fv(p.s0), fv(p.s1)] : [fv(p.s0), fv(p.s1)];
      while (xs.length <= i) xs.push(p.p * xs[xs.length - 1] + p.q * xs[xs.length - 2]);
      return xs[i];
    }
    case "multiplicative": {
      const xs = [p.s0, p.s1];
      while (xs.length <= i) {
        const n = xs.length;
        xs.push(n % 2 === 0 ? xs[n - 2] * xs[n - 1] : xs[n - 2] / xs[n - 1]);
      }
      return xs[i];
    }
    case "fraction": {
      if (p.kind === "staggered") return (p.n0 + p.dn * Math.floor(i / 2)) / (p.d0 + p.dd * Math.ceil(i / 2));
      if (p.kind === "linear-ratio") return (p.n0 + p.dn * i) / (p.d0 + p.dd * i);
      return (i + p.n0) ** (p.power ?? 2) / (p.d0 + p.dd * i);
    }
    case "mixed-exponential": {
      let x = p.start;
      for (let k = 1; k <= i; k++) x = p.r * x + p.gamma + p.beta * p.s ** k;
      return x;
    }
  }
}

type Meta = FamilyParams & { shown: number; terms: string[] };

describe("Sequence puzzle families", () => {
  for (const d of ["medium", "hard"] as const) {
    const L = FAMILY_LIMITS[d];
    for (const f of L.families) {
      const qs = Array.from({ length: N }, (_, i) => familyQuestion(questionRng(`fam-${d}-${f}`, i), d, f));

      it(`${d} ${f}: answer and shown terms match an independent computation`, () => {
        for (const q of qs) {
          const m = q.meta as unknown as Meta;
          expect(close(num(q.answerText), termAt(m, m.shown))).toBe(true);
          if (q.display.kind !== "sequence") throw new Error("expected a sequence");
          expect(q.display.terms).toHaveLength(m.shown + 1);
          expect(q.display.terms.at(-1)).toBeNull();
          q.display.terms.slice(0, -1).forEach((t, i) => expect(close(num(String(t)), termAt(m, i))).toBe(true));
        }
      });

      it(`${d} ${f}: one correct option, no repeats, fractions in lowest terms`, () => {
        for (const q of qs) {
          expect(q.options).toHaveLength(5);
          expect(new Set(q.options).size).toBe(5);
          expect(q.options![q.correctIndex!]).toBe(q.answerText);
          const ans = num(q.answerText);
          expect(q.options!.filter((o) => close(num(o), ans))).toHaveLength(1);
          for (const s of [...(q.display.kind === "sequence" ? q.display.terms : []), ...q.options!]) {
            if (s === null || !String(s).includes("/")) continue;
            const [a, b] = String(s).split("/").map(Number);
            expect(gcd(a, b)).toBe(1);
            expect(b).toBeGreaterThan(1);
          }
        }
      });

      it(`${d} ${f}: limits hold and the explanation has a three-step hint ladder`, () => {
        for (const q of qs) {
          const m = q.meta as unknown as Meta;
          for (const t of m.terms) {
            expect(Math.abs(num(t))).toBeLessThanOrEqual(L.maxAbs);
            if (t.includes("/")) expect(Number(t.split("/")[1])).toBeLessThanOrEqual(L.maxDen);
          }
          // A cycle of period p is shown for at least 2p steps.
          if (m.family === "op-cycle") {
            expect(m.ops.length).toBeLessThanOrEqual(L.maxPeriod);
            expect(m.shown - 1).toBeGreaterThanOrEqual(2 * m.ops.length);
          }
          expect(q.solution).toMatch(/^Hint 1: .+\nHint 2: .+\nHint 3: .+\n/);
        }
      });
    }
  }

  it("matches the examples in Rudra's doc", () => {
    const check = (p: FamilyParams, terms: number[]) => terms.forEach((t, i) => expect(close(termAt(p, i), t)).toBe(true));
    check({ family: "polynomial", kind: "square-diffs", start: -8, shift: 1, offset: 0 }, [-8, -7, -3, 6, 22, 47, 83]);
    check(
      {
        family: "op-cycle",
        start: 3,
        ops: [
          { kind: "×", k: 4 },
          { kind: "+", k: 2 },
        ],
      },
      [3, 12, 14, 56, 58, 232, 234],
    );
    check({ family: "drifting", start: { n: 8, d: 1 }, m0: { n: 1, d: 2 }, dm: { n: 1, d: 2 }, c0: 0, dc: 1 }, [8, 4, 5, 19 / 2, 22, 59, 182]);
    check({ family: "linear", opening: { n: 2, d: 1 }, s0: { n: 3, d: 1 }, s1: { n: 4, d: 1 }, p: 1, q: 1 }, [2, 3, 4, 7, 11, 18, 29]);
    check({ family: "linear", opening: null, s0: { n: 1, d: 1 }, s1: { n: 2, d: 1 }, p: 2, q: 1 }, [1, 2, 5, 12, 29, 70, 169]);
    check({ family: "linear", opening: null, s0: { n: 2, d: 3 }, s1: { n: 1, d: 1 }, p: 1, q: 3 }, [2 / 3, 1, 3, 6, 15, 33, 78]);
    check({ family: "multiplicative", s0: 2, s1: 3 }, [2, 3, 6, 1 / 2, 3, 1 / 6, 1 / 2]);
    check({ family: "fraction", kind: "staggered", n0: 3, dn: 2, d0: 2, dd: 2 }, [3 / 2, 3 / 4, 5 / 4, 5 / 6, 7 / 6, 7 / 8]);
    check({ family: "fraction", kind: "linear-ratio", n0: 8, dn: 1, d0: 8, dd: 2 }, [1, 9 / 10, 5 / 6, 11 / 14, 3 / 4, 13 / 18, 7 / 10]);
    check({ family: "mixed-exponential", start: 1, r: 3, s: 2, beta: -1, gamma: 5 }, [1, 6, 19, 54, 151, 426, 1219]);
  });

  it("every family turns up in Number Sequences, and the families format uses only them", () => {
    for (const d of ["medium", "hard"] as const) {
      const seen = new Set<FamilyName>();
      for (let i = 0; i < 800; i++) {
        const m = numberSequencesGenerator(questionRng(`mix-${d}`, i), d).meta as { family?: FamilyName };
        if (m.family) seen.add(m.family);
      }
      expect([...seen].sort()).toEqual([...FAMILY_LIMITS[d].families].sort());
    }
    for (let i = 0; i < 50; i++) expect("family" in numberSequencesGenerator(questionRng("only", i), "medium", { variant: "families" }).meta).toBe(true);
    for (let i = 0; i < 100; i++) expect("family" in numberSequencesGenerator(questionRng("easy", i), "easy").meta).toBe(false);
  });
});
