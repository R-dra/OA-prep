import { describe, expect, it } from "vitest";
import { BOOK_LIMITS, orderbooksGenerator, type BookKind } from "../drills/generators/orderbooks";
import { DIFFICULTIES, type BookLevel } from "../drills/types";
import { checkMcqShape, sample } from "./helpers";

type M = { kind: BookKind; bids: BookLevel[]; asks: BookLevel[]; qty?: number; side?: "asks" | "bids"; limit?: number };
const cents = (p: number) => Math.round(p * 100);

/** Independent book maths in integer cents. Returns the exact value. */
function independent(m: M): number {
  const bb = cents(m.bids[0].price);
  const ba = cents(m.asks[0].price);
  const fill = (side: BookLevel[], qty: number) => {
    let left = qty;
    let cost = 0;
    let last = 0;
    for (const l of side) {
      if (left === 0) break;
      const t = Math.min(left, l.size);
      cost += t * cents(l.price);
      left -= t;
      last = cents(l.price);
    }
    return { avg: cost / qty / 100, last: last / 100 };
  };
  switch (m.kind) {
    case "spread":
      return (ba - bb) / 100;
    case "mid":
      return (ba + bb) / 200;
    case "buy-fill":
      return fill(m.asks, m.qty!).avg;
    case "sell-fill":
      return fill(m.bids, m.qty!).avg;
    case "depth":
      return m.asks.filter((l) => cents(l.price) <= cents(m.limit!)).reduce((s, l) => s + l.size, 0);
    case "worst-price":
      return fill(m.asks, m.qty!).last;
  }
}

const dpFor = (k: BookKind) => (k === "depth" ? 0 : k === "mid" || k.endsWith("fill") ? 3 : 2);

describe("Orderbooks generator", () => {
  for (const d of DIFFICULTIES) {
    const qs = sample(orderbooksGenerator, d);
    it(`${d}: stated answer equals independent book maths`, () => {
      for (const q of qs) {
        const m = q.meta as M;
        expect(q.answerValue!).toBeCloseTo(independent(m), 9);
        expect(q.answerText).toBe(independent(m).toFixed(dpFor(m.kind)));
      }
    });
    it(`${d}: exactly one option is correct and none repeat`, () => {
      for (const q of qs) {
        checkMcqShape(q);
        const m = q.meta as M;
        expect(q.options!.filter((o) => o === independent(m).toFixed(dpFor(m.kind)))).toHaveLength(1);
      }
    });
    it(`${d}: books are well formed and within limits`, () => {
      const L = BOOK_LIMITS[d];
      for (const q of qs) {
        const m = q.meta as M;
        expect(L.kinds).toContain(m.kind);
        expect(m.bids).toHaveLength(L.levels);
        expect(m.asks).toHaveLength(L.levels);
        expect(cents(m.bids[0].price)).toBeLessThan(cents(m.asks[0].price));
        m.bids.forEach((l, i) => i && expect(cents(l.price)).toBeLessThan(cents(m.bids[i - 1].price)));
        m.asks.forEach((l, i) => i && expect(cents(l.price)).toBeGreaterThan(cents(m.asks[i - 1].price)));
        if (m.qty) {
          const side = m.kind === "sell-fill" ? m.bids : m.asks;
          let left = m.qty;
          let levels = 0;
          for (const l of side) {
            if (left <= 0) break;
            left -= l.size;
            levels++;
          }
          expect(levels).toBeLessThanOrEqual(L.maxLevelsWalked);
        }
      }
    });
  }
});
