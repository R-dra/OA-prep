import type { RNG } from "../../rng";
import { buildOptions } from "../options";
import type { BookLevel, Difficulty, Generator } from "../types";

export type BookKind = "spread" | "mid" | "buy-fill" | "sell-fill" | "depth" | "worst-price";

export const BOOK_LIMITS: Record<Difficulty, { kinds: BookKind[]; levels: number; maxLevelsWalked: number }> = {
  easy: { kinds: ["spread", "mid", "depth"], levels: 3, maxLevelsWalked: 2 },
  medium: { kinds: ["spread", "mid", "buy-fill", "sell-fill", "depth", "worst-price"], levels: 4, maxLevelsWalked: 2 },
  hard: { kinds: ["mid", "buy-fill", "sell-fill", "depth", "worst-price"], levels: 5, maxLevelsWalked: 4 },
};

/** Prices are built in integer cents so there is no float drift in the book itself. */
function buildBook(rng: RNG, levels: number): { bids: BookLevel[]; asks: BookLevel[] } {
  const tick = rng.pick([1, 5]);
  const mid = rng.int(20, 400) * 100;
  const half = rng.int(1, 3) * tick;
  const bids: BookLevel[] = [];
  const asks: BookLevel[] = [];
  let b = mid - half;
  let a = mid + half + (rng.chance(0.5) ? tick : 0);
  for (let i = 0; i < levels; i++) {
    bids.push({ price: b / 100, size: rng.int(1, 15) * 100 });
    asks.push({ price: a / 100, size: rng.int(1, 15) * 100 });
    b -= rng.int(1, 3) * tick;
    a += rng.int(1, 3) * tick;
  }
  return { bids, asks };
}

/** Walk one side of the book for `qty` shares. Returns average and worst price. */
export function walk(side: BookLevel[], qty: number): { avg: number; worst: number; levels: number } | null {
  let left = qty;
  let cost = 0;
  let worst = side[0].price;
  let levels = 0;
  for (const l of side) {
    if (left <= 0) break;
    const take = Math.min(left, l.size);
    cost += take * Math.round(l.price * 100);
    left -= take;
    worst = l.price;
    levels++;
  }
  if (left > 0) return null;
  return { avg: cost / qty / 100, worst, levels };
}

const p2 = (x: number) => x.toFixed(2);
const p3 = (x: number) => x.toFixed(3);

export const orderbooksGenerator: Generator = (rng, difficulty) => {
  const L = BOOK_LIMITS[difficulty];
  const { bids, asks } = buildBook(rng, L.levels);
  const kind = rng.pick(L.kinds);
  const [bb, ba] = [bids[0].price, asks[0].price];
  const meta: Record<string, unknown> = { kind, bids, asks };
  let prompt = "";
  let answerText = "";
  let answer = 0;
  let mistakes: string[] = [];
  let solution = "";
  let show = p2;

  switch (kind) {
    case "spread": {
      answer = (Math.round(ba * 100) - Math.round(bb * 100)) / 100;
      prompt = "What is the bid–ask spread?";
      mistakes = [p2((ba + bb) / 2), p2(asks[1].price - bb), p2(ba - bids[1].price), p2(answer * 2), p2(answer / 2)];
      solution = `Best ask − best bid = ${p2(ba)} − ${p2(bb)} = ${p2(answer)}.`;
      break;
    }
    case "mid": {
      answer = (Math.round(ba * 100) + Math.round(bb * 100)) / 200;
      show = p3;
      prompt = "What is the mid price?";
      mistakes = [p3((ba - bb) / 2), p3((ba + asks[1].price + bb + bids[1].price) / 4), p3(ba), p3(bb), p3(answer + 0.01)];
      solution = `(Best bid + best ask) ÷ 2 = (${p2(bb)} + ${p2(ba)}) ÷ 2 = ${p3(answer)}.`;
      break;
    }
    case "buy-fill":
    case "sell-fill": {
      const side = kind === "buy-fill" ? asks : bids;
      const other = kind === "buy-fill" ? bids : asks;
      const k = rng.int(2, Math.min(L.maxLevelsWalked, side.length));
      const full = side.slice(0, k - 1).reduce((s, l) => s + l.size, 0);
      const partial = rng.int(1, side[k - 1].size / 100) * 100;
      const qty = full + partial;
      const w = walk(side, qty)!;
      answer = w.avg;
      show = p3;
      const verb = kind === "buy-fill" ? "buy" : "sell";
      prompt = `You ${verb} ${qty.toLocaleString("en-GB")} shares with a market order. What is your average fill price? (3 d.p.)`;
      const touched = side.slice(0, k).map((l) => l.price);
      const otherWalk = walk(other, qty);
      mistakes = [
        p3(side[0].price), // only the best price
        p3(touched.reduce((a, b) => a + b, 0) / touched.length), // unweighted average
        p3(w.worst), // last price touched
        otherWalk ? p3(otherWalk.avg) : "", // walked the wrong side
        p3((bb + ba) / 2),
      ];
      const used = side.slice(0, k).map((l, i) => `${i === k - 1 ? partial : l.size} × ${p2(l.price)}`);
      solution = `Take liquidity from the ${kind === "buy-fill" ? "asks" : "bids"}, best price first: ${used.join(" + ")}, then divide by ${qty}. Average = ${p3(answer)}.`;
      Object.assign(meta, { qty, side: kind === "buy-fill" ? "asks" : "bids" });
      break;
    }
    case "depth": {
      const k = rng.int(1, Math.min(L.maxLevelsWalked + 1, asks.length));
      const limit = asks[k - 1].price;
      answer = asks.slice(0, k).reduce((s, l) => s + l.size, 0);
      show = (x) => String(x);
      prompt = `How many shares can you buy at a price of ${p2(limit)} or better?`;
      mistakes = [
        String(asks[k - 1].size),
        String(asks.slice(0, k + 1).reduce((s, l) => s + l.size, 0)),
        String(asks.slice(0, Math.max(1, k - 1)).reduce((s, l) => s + l.size, 0)),
        String(bids.slice(0, k).reduce((s, l) => s + l.size, 0)),
        String(answer + 100),
      ];
      solution = `Add up the ask sizes priced at ${p2(limit)} or lower: ${asks.slice(0, k).map((l) => l.size).join(" + ")} = ${answer}.`;
      Object.assign(meta, { limit });
      break;
    }
    case "worst-price": {
      const k = rng.int(2, Math.min(L.maxLevelsWalked, asks.length));
      const qty = asks.slice(0, k - 1).reduce((s, l) => s + l.size, 0) + rng.int(1, asks[k - 1].size / 100) * 100;
      const w = walk(asks, qty)!;
      answer = w.worst;
      prompt = `You buy ${qty.toLocaleString("en-GB")} shares with a market order. What is the highest price you pay?`;
      mistakes = [p2(ba), p2(asks[k]?.price ?? asks[k - 2].price), p2(asks[Math.max(0, k - 2)].price), p2(w.avg), p2(bids[k - 1].price)];
      solution = `${qty} shares use up ${k - 1} full ask level${k > 2 ? "s" : ""} and part of the ask at ${p2(answer)}, so that is the highest price.`;
      Object.assign(meta, { qty });
      break;
    }
  }
  answerText = show(answer);
  const { options, correctIndex } = buildOptions(rng, answerText, mistakes, 5, (k) =>
    show === p2 || show === p3 ? show(answer + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.01) : String(answer + Math.ceil(k / 2) * 100 * (k % 2 ? 1 : -1)),
  );
  return {
    prompt,
    display: { kind: "orderbook", bids, asks },
    skills: ["order-books", kind === "depth" ? "addition" : "decimals"],
    answerText,
    answerValue: answer,
    options,
    correctIndex,
    solution,
    meta,
  };
};
