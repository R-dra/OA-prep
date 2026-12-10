import { describe, expect, it } from "vitest";
import { makeAMarketGenerator, MARKET_LIMITS, type MarketMeta } from "../drills/generators/makeAMarket";
import { intervalsGenerator, INTERVAL_LIMITS, type IntervalKind } from "../drills/generators/intervals";
import { fermiGenerator, FERMI_LIMITS, type FermiKind } from "../drills/generators/fermi";
import { intervalMarks, logMarks, marketMarks } from "../drills/scoring";
import { DIFFICULTIES } from "../drills/types";
import { sample } from "./helpers";

/** Exact distribution of a function of n dice, by enumeration. */
function diceEV(n: number, f: (r: number[]) => number): number {
  let outs: number[][] = [[]];
  for (let i = 0; i < n; i++) outs = outs.flatMap((o) => [1, 2, 3, 4, 5, 6].map((x) => [...o, x]));
  return outs.reduce((s, o) => s + f(o), 0) / outs.length;
}

describe("Make a Market generator", () => {
  for (const d of DIFFICULTIES) {
    const qs = sample(makeAMarketGenerator, d);
    it(`${d}: the hidden value is recomputed from the draws and lies in range`, () => {
      for (const q of qs) {
        const m = q.meta as MarketMeta;
        const sum = m.draws.reduce((a, b) => a + b, 0);
        const truth = m.kind === "dice-max" ? Math.max(...m.draws) : m.kind === "dice-product" ? m.draws[0] * m.draws[1] : sum;
        expect(q.answerValue).toBe(truth);
        expect(truth).toBeGreaterThanOrEqual(m.min);
        expect(truth).toBeLessThanOrEqual(m.max);
        expect(q.scoreScale).toBe(m.max - m.min);
      }
    });
    it(`${d}: fair values match enumeration`, () => {
      for (const q of qs) {
        const m = q.meta as MarketMeta;
        const n = m.draws.length;
        if (m.kind === "dice-sum") expect(m.ev).toBeCloseTo(diceEV(n, (r) => r.reduce((a, b) => a + b, 0)), 9);
        if (m.kind === "dice-max") expect(m.ev).toBeCloseTo(diceEV(n, (r) => Math.max(...r)), 9);
        if (m.kind === "dice-product") expect(m.ev).toBeCloseTo(diceEV(2, (r) => r[0] * r[1]), 9);
        if (m.kind === "dice-known") expect(m.ev).toBeCloseTo(m.known! + diceEV(n - 1, (r) => r.reduce((a, b) => a + b, 0)), 9);
        if (m.kind === "coin-heads") expect(m.ev).toBe(n / 2);
        if (m.kind === "card-sum") expect(m.ev).toBe(7 * n);
      }
    });
    it(`${d}: scenario sizes stay within limits`, () => {
      const L = MARKET_LIMITS[d];
      for (const q of qs) {
        const m = q.meta as MarketMeta;
        expect(L.kinds).toContain(m.kind);
        if (m.kind.startsWith("dice") && m.kind !== "dice-product") expect(m.draws.length).toBeLessThanOrEqual(L.maxDice);
        if (m.kind === "card-sum") expect(m.draws.length).toBeLessThanOrEqual(L.maxCards);
      }
    });
  }
  it("scores width and capture", () => {
    expect(marketMarks(9, 12, 10, 15)).toEqual({ outcome: "correct", marks: 0.8 });
    expect(marketMarks(9, 12, 13, 15)).toEqual({ outcome: "wrong", marks: 0 });
    expect(marketMarks(10, 10, 10, 15)).toEqual({ outcome: "correct", marks: 1 });
    expect(marketMarks(12, 9, 10, 15).outcome).toBe("wrong");
    expect(marketMarks(0, 100, 10, 15).marks).toBe(0);
  });
});

describe("Intervals generator", () => {
  const independent = (m: { kind: IntervalKind } & Record<string, number>) => {
    switch (m.kind) {
      case "product":
        return m.a * m.b * m.c;
      case "power":
        return Math.pow(m.base, m.exp);
      case "sqrt":
        return Math.pow(m.n, 0.5);
      case "compound": {
        let v = m.p;
        for (let i = 0; i < m.n; i++) v *= 1 + m.r / 100;
        return v;
      }
      case "division":
        return m.a / m.b;
    }
  };
  for (const d of DIFFICULTIES) {
    const qs = sample(intervalsGenerator, d);
    it(`${d}: hidden value equals the independent calculation and is positive`, () => {
      for (const q of qs) {
        const truth = independent(q.meta as never);
        expect(q.answerValue! / truth).toBeCloseTo(1, 9);
        expect(truth).toBeGreaterThan(0);
      }
    });
    it(`${d}: kinds and sizes stay within limits`, () => {
      for (const q of qs) {
        const m = q.meta as { kind: IntervalKind } & Record<string, number>;
        expect(INTERVAL_LIMITS[d].kinds).toContain(m.kind);
        if (m.kind === "power") expect(Math.pow(m.base, m.exp)).toBeLessThanOrEqual(INTERVAL_LIMITS[d].maxPowerValue);
        if (m.kind === "sqrt") expect(Number.isInteger(Math.sqrt(m.n))).toBe(false);
      }
    });
  }
  it("scores low/high when the range holds the answer", () => {
    expect(intervalMarks(80, 100, 90)).toEqual({ outcome: "correct", marks: 0.8 });
    expect(intervalMarks(80, 100, 101)).toEqual({ outcome: "wrong", marks: 0 });
    expect(intervalMarks(100, 80, 90).outcome).toBe("wrong");
    expect(intervalMarks(0, 80, 10).outcome).toBe("wrong");
  });
});

describe("Fermi generator", () => {
  const independent = (m: { kind: FermiKind } & Record<string, number>) => {
    switch (m.kind) {
      case "cafes":
        return (m.pop * m.perDay * m.share) / 100 / m.capacity;
      case "buses":
        return (2 * m.commuters * m.share) / 100 / m.load / m.trips;
      case "storage":
        return (m.users * m.photos * m.mb * m.days) / 1_000_000;
      case "fuel":
        return (m.cars * m.km * m.per100) / 100;
      case "mechanics":
        return (m.households * m.bikes * m.services) / m.perDay / m.workDays;
    }
  };
  for (const d of DIFFICULTIES) {
    const qs = sample(fermiGenerator, d);
    it(`${d}: answer equals the product of the stated givens`, () => {
      for (const q of qs) expect(q.answerValue! / independent(q.meta as never)).toBeCloseTo(1, 9);
    });
    it(`${d}: givens use the difficulty's significant figures`, () => {
      const sf = FERMI_LIMITS[d].sigFigs;
      for (const q of qs) {
        const m = q.meta as Record<string, unknown>;
        expect(FERMI_LIMITS[d].kinds).toContain(m.kind);
        for (const [k, v] of Object.entries(m)) {
          if (typeof v !== "number" || k === "workDays" || k === "days") continue;
          expect(Number(v.toPrecision(sf))).toBe(v);
        }
      }
    });
  }
  it("scores by orders of magnitude", () => {
    expect(logMarks(1000, 1000)).toEqual({ outcome: "correct", marks: 1 });
    expect(logMarks(1900, 1000).outcome).toBe("correct");
    expect(logMarks(10_000, 1000)).toEqual({ outcome: "wrong", marks: 0 });
    expect(logMarks(100, 1000).marks).toBe(0);
    expect(logMarks(3162.2776601683795, 1000).marks).toBeCloseTo(0.5, 3);
  });
});
