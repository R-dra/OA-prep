import type { RNG } from "../../rng";
import { fmt } from "../../format";
import type { Difficulty, Generator } from "../types";

export type MarketKind = "dice-sum" | "coin-heads" | "card-sum" | "dice-max" | "dice-product" | "dice-known";

export const MARKET_LIMITS: Record<Difficulty, { kinds: MarketKind[]; maxDice: number; maxCards: number }> = {
  easy: { kinds: ["dice-sum", "coin-heads"], maxDice: 3, maxCards: 2 },
  medium: { kinds: ["dice-sum", "coin-heads", "card-sum", "dice-max"], maxDice: 4, maxCards: 2 },
  hard: { kinds: ["dice-sum", "card-sum", "dice-max", "dice-product", "dice-known"], maxDice: 5, maxCards: 3 },
};

const die = (rng: RNG) => rng.int(1, 6);

/** Draw `k` cards (ranks 1–13, four of each) without replacement. */
function drawCards(rng: RNG, k: number): number[] {
  const deck = Array.from({ length: 52 }, (_, i) => (i % 13) + 1);
  return rng.shuffle(deck).slice(0, k);
}

export type MarketMeta = {
  kind: MarketKind;
  draws: number[];
  truth: number;
  min: number;
  max: number;
  ev: number;
  sd: number;
  known?: number;
};

function scenario(rng: RNG, d: Difficulty): { prompt: string; meta: MarketMeta } {
  const L = MARKET_LIMITS[d];
  const kind = rng.pick(L.kinds);
  switch (kind) {
    case "dice-sum": {
      const n = rng.int(2, L.maxDice);
      const draws = Array.from({ length: n }, () => die(rng));
      return {
        prompt: `${n} fair dice are rolled. Make a market on their total.`,
        meta: { kind, draws, truth: draws.reduce((a, b) => a + b, 0), min: n, max: 6 * n, ev: 3.5 * n, sd: Math.sqrt((n * 35) / 12) },
      };
    }
    case "coin-heads": {
      const n = rng.int(10, 20);
      const draws: number[] = Array.from({ length: n }, () => (rng.chance(0.5) ? 1 : 0));
      return {
        prompt: `A fair coin is tossed ${n} times. Make a market on the number of heads.`,
        meta: { kind, draws, truth: draws.reduce((a, b) => a + b, 0), min: 0, max: n, ev: n / 2, sd: Math.sqrt(n) / 2 },
      };
    }
    case "card-sum": {
      const k = rng.int(2, L.maxCards);
      const draws = drawCards(rng, k);
      // Rank variance for one card is 14; without replacement, scale by (52 − k)/51.
      const sd = Math.sqrt(k * 14 * ((52 - k) / 51));
      return {
        prompt: `${k} cards are dealt from a shuffled 52-card deck (A = 1, J = 11, Q = 12, K = 13). Make a market on their total.`,
        meta: { kind, draws, truth: draws.reduce((a, b) => a + b, 0), min: k, max: 13 * k, ev: 7 * k, sd },
      };
    }
    case "dice-max": {
      const n = rng.int(3, L.maxDice);
      const draws = Array.from({ length: n }, () => die(rng));
      let ev = 0;
      let ev2 = 0;
      for (let m = 1; m <= 6; m++) {
        const p = (m ** n - (m - 1) ** n) / 6 ** n;
        ev += m * p;
        ev2 += m * m * p;
      }
      return {
        prompt: `${n} fair dice are rolled. Make a market on the highest number showing.`,
        meta: { kind, draws, truth: Math.max(...draws), min: 1, max: 6, ev, sd: Math.sqrt(ev2 - ev * ev) },
      };
    }
    case "dice-product": {
      const draws = [die(rng), die(rng)];
      // E[XY] = 3.5², Var = E[X²]² − 3.5⁴ with E[X²] = 91/6.
      return {
        prompt: "Two fair dice are rolled. Make a market on the product of the two numbers.",
        meta: { kind, draws, truth: draws[0] * draws[1], min: 1, max: 36, ev: 12.25, sd: Math.sqrt((91 / 6) ** 2 - 3.5 ** 4) },
      };
    }
    case "dice-known": {
      const n = rng.int(3, L.maxDice);
      const draws = Array.from({ length: n }, () => die(rng));
      const known = draws[0];
      return {
        prompt: `${n} fair dice are rolled. You are told one of them shows ${known}. Make a market on the total.`,
        meta: {
          kind,
          draws,
          known,
          truth: draws.reduce((a, b) => a + b, 0),
          min: known + (n - 1),
          max: known + 6 * (n - 1),
          ev: known + 3.5 * (n - 1),
          sd: Math.sqrt(((n - 1) * 35) / 12),
        },
      };
    }
  }
}

export const makeAMarketGenerator: Generator = (rng, difficulty) => {
  const { prompt, meta } = scenario(rng, difficulty);
  const scale = meta.max - meta.min;
  const lo = Math.max(meta.min, Math.round(meta.ev - meta.sd));
  const hi = Math.min(meta.max, Math.round(meta.ev + meta.sd));
  return {
    prompt,
    display: { kind: "text" },
    skills: ["market-making", "expected-value"],
    answerText: String(meta.truth),
    answerValue: meta.truth,
    inputLabels: ["Bid", "Ask"],
    scoreScale: scale,
    solution: `Fair value is ${fmt(meta.ev, 2)} (standard deviation ≈ ${fmt(meta.sd, 2)}), and outcomes run from ${meta.min} to ${meta.max}. A market about one standard deviation each side, such as ${lo} @ ${hi}, balances width against the chance of missing. The outcome was ${meta.truth}${meta.kind === "dice-max" || meta.kind === "dice-sum" || meta.kind === "dice-known" || meta.kind === "dice-product" ? ` (dice: ${meta.draws.join(", ")})` : meta.kind === "card-sum" ? ` (cards: ${meta.draws.join(", ")})` : ""}.`,
    meta,
  };
};
