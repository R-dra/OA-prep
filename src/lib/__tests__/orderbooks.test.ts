import { describe, expect, it } from "vitest";
import {
  BOARD_LIMITS,
  buildBoard,
  checkTrade,
  decodeBoardResponse,
  encodeBoardResponse,
  isArbitrage,
  isMinimalArbitrage,
  orderbooksGenerator,
  scoreBoard,
  claims,
  type BoardCard,
  type BoardMeta,
  type Trade,
} from "../drills/generators/orderbooks";
import { grade } from "../drills/run";
import { DIFFICULTIES } from "../drills/types";
import { createRng } from "../rng";
import { sample } from "./helpers";

const N = 150;

/** Independent check: is there any flat, profitable trade with |qty| ≤ 2? Uses plain loops, not the generator's search. */
function anyArbitrage(cards: BoardCard[]): boolean {
  const n = cards.length;
  const total = 5 ** n;
  for (let code = 1; code < total; code++) {
    let c = code;
    const net = [0, 0, 0];
    let cash = 0;
    for (let i = 0; i < n; i++) {
      const q = (c % 5) - 2;
      c = Math.floor(c / 5);
      if (!q) continue;
      for (let k = 0; k < 3; k++) net[k] += q * cards[i].items[k];
      cash += q > 0 ? -q * cards[i].buy : -q * cards[i].sell;
    }
    if (net[0] === 0 && net[1] === 0 && net[2] === 0 && cash > 0) return true;
  }
  return false;
}

describe("Orderbooks arbitrage boards", () => {
  it("checks trades by hand-built examples", () => {
    const cards: BoardCard[] = [
      { items: [1, 0, 0], buy: 8, sell: 7 },
      { items: [1, 0, 0], buy: 11, sell: 9 },
      { items: [1, 1, 0], buy: 30, sell: 28 },
      { items: [0, 1, 0], buy: 18, sell: 17 },
    ];
    // Buy Wood at 8, sell Wood at 9.
    expect(checkTrade(cards, [1, -1, 0, 0])).toMatchObject({ flat: true, profit: 1 });
    expect(isMinimalArbitrage(cards, [1, -1, 0, 0])).toBe(true);
    // Buy Wood 8 + Brick 18 = 26, sell bundle at 28.
    expect(isMinimalArbitrage(cards, [1, 0, -1, 1])).toBe(true);
    // Twice an arbitrage, or two glued together, is not a single find.
    expect(isArbitrage(cards, [2, -2, 0, 0])).toBe(true);
    expect(isMinimalArbitrage(cards, [2, -2, 0, 0])).toBe(false);
    expect(isMinimalArbitrage(cards, [2, -1, -1, 1])).toBe(false);
    // Not flat, or flat and losing.
    expect(isArbitrage(cards, [1, 0, 0, 0])).toBe(false);
    expect(isArbitrage(cards, [-1, 1, 0, 0])).toBe(false);
  });

  for (const d of DIFFICULTIES) {
    const L = BOARD_LIMITS[d];
    const qs = sample(orderbooksGenerator, d, N);
    it(`${d}: card counts, quantities and prices stay in limits`, () => {
      for (const q of qs) {
        const { cards } = q.meta as BoardMeta;
        expect(cards.length >= L.cards[0] && cards.length <= L.cards[1]).toBe(true);
        for (const c of cards) {
          expect(c.sell).toBeGreaterThan(0);
          expect(c.buy).toBeGreaterThan(c.sell);
          expect(c.items.every((n) => n >= 0 && n <= L.maxCoef)).toBe(true);
          expect(c.items.some((n) => n > 0)).toBe(true);
        }
      }
    });
    it(`${d}: each planted quote's trade is a real minimal arbitrage, checked by hand`, () => {
      for (const q of qs) {
        const m = q.meta as BoardMeta;
        expect(m.plantTrades).toHaveLength(m.planted.length);
        m.plantTrades.forEach((t, p) => {
          let cash = 0;
          const net = [0, 0, 0];
          t.forEach((x, i) => {
            for (let k = 0; k < 3; k++) net[k] += x * m.cards[i].items[k];
            cash += x > 0 ? -x * m.cards[i].buy : -x * m.cards[i].sell;
          });
          expect(net).toEqual([0, 0, 0]);
          expect(cash).toBeGreaterThanOrEqual(L.edge[0]);
          expect(isMinimalArbitrage(m.cards, t)).toBe(true);
          expect(claims(m.planted, t)).toEqual([m.planted[p]]);
        });
      }
    });
    it(`${d}: every arbitrage uses a planted quote (independent search on the rest)`, () => {
      for (const q of qs.slice(0, 60)) {
        const m = q.meta as BoardMeta;
        const rest = m.cards.filter((_, i) => !m.planted.includes(i));
        expect(anyArbitrage(rest)).toBe(false);
        expect(anyArbitrage(m.cards)).toBe(m.planted.length > 0);
      }
    });
  }

  it("boards with no plants have no arbitrage", () => {
    let checked = 0;
    for (let i = 0; i < 400 && checked < 20; i++) {
      const m = buildBoard(createRng(`empty-${i}`), "hard");
      if (m.planted.length) continue;
      checked++;
      expect(anyArbitrage(m.cards)).toBe(false);
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("grades a board: each planted quote scores once, fakes count as wrong", () => {
    let q = orderbooksGenerator(createRng("grade-board"), "medium");
    for (let i = 0; (q.meta as BoardMeta).planted.length < 2; i++) q = orderbooksGenerator(createRng(`grade-board-${i}`), "medium");
    const m = q.meta as BoardMeta;
    const drill = { answerType: "arb-board" as const, scoring: "arb-found" as const };
    expect(grade(q, drill, encodeBoardResponse({ found: m.plantTrades, wrong: 0 }))).toEqual({ outcome: "correct", marks: m.planted.length });
    const fake: Trade = m.cards.map((_, i) => (i === 0 ? 1 : 0));
    const r = decodeBoardResponse(encodeBoardResponse({ found: [m.plantTrades[0], m.plantTrades[0], fake], wrong: 1 }))!;
    const s = scoreBoard(m, r);
    expect(s.valid).toBe(1);
    expect(s.wrong).toBe(2);
    expect(s.marks).toBe(1 - 1);
    expect(s.outcome).toBe("wrong");
    expect(grade(q, drill, encodeBoardResponse({ found: [], wrong: 0 })).outcome).toBe("skipped");
  });
});
