/**
 * Orderbooks: arbitrage boards.
 *
 * A board is a set of cards. Each card is one item or a bundle of Wood, Brick
 * and Metal, quoted with a Buy price (what you pay, the ask) and a Sell price
 * (what you receive, the bid). An arbitrage is a set of trades that leaves you
 * holding nothing and makes money.
 *
 * Most cards are priced around a hidden fair value with Sell < fair ≤ Buy,
 * which makes any flat combination of them lose money. The generator then
 * plants mispriced cards. Every arbitrage must use at least one planted card,
 * so each planted card is one opportunity: a find counts the planted cards it
 * uses that weren't already claimed. (Counting every distinct combination
 * instead rewards finding the same mispricing five different ways.)
 */
import type { RNG } from "../../rng";
import type { Difficulty, Generator } from "../types";

export const ITEMS = ["Wood", "Brick", "Metal"] as const;
/** Units of Wood, Brick and Metal in a card. */
export type Bundle = [number, number, number];
export type BoardCard = { items: Bundle; buy: number; sell: number };
/** Signed quantity per card: + buys at the Buy price, − sells at the Sell price. */
export type Trade = number[];

export type PlantKind = "cross" | "rich-bundle" | "cheap-bundle";

export const BOARD_LIMITS: Record<
  Difficulty,
  { cards: [number, number]; maxCoef: number; plants: [number, number]; edge: [number, number]; value: [number, number] }
> = {
  easy: { cards: [5, 6], maxCoef: 1, plants: [1, 2], edge: [2, 4], value: [8, 25] },
  medium: { cards: [6, 7], maxCoef: 2, plants: [1, 2], edge: [1, 3], value: [8, 40] },
  hard: { cards: [7, 8], maxCoef: 2, plants: [0, 3], edge: [1, 2], value: [10, 60] },
};

/** The most of one card the board UI lets you trade. */
export const MAX_QTY = 3;
export const WRONG_SUBMIT_PENALTY = 0.5;

export function bundleLabel(b: Bundle): string {
  return b
    .map((n, i) => (n === 0 ? "" : n === 1 ? ITEMS[i] : `${n} ${ITEMS[i]}`))
    .filter(Boolean)
    .join(" + ");
}

export type TradeCheck = { net: Bundle; profit: number; flat: boolean; empty: boolean };

/** Net position and cash from a trade. Profit = money from sells − money for buys. */
export function checkTrade(cards: BoardCard[], trade: Trade): TradeCheck {
  const net: Bundle = [0, 0, 0];
  let profit = 0;
  let empty = true;
  trade.forEach((q, i) => {
    if (!q) return;
    empty = false;
    for (let k = 0; k < 3; k++) net[k] += q * cards[i].items[k];
    profit += q > 0 ? -q * cards[i].buy : -q * cards[i].sell;
  });
  return { net, profit, flat: net.every((n) => n === 0), empty };
}

export function isArbitrage(cards: BoardCard[], trade: Trade): boolean {
  const c = checkTrade(cards, trade);
  return !c.empty && c.flat && c.profit > 0;
}

/** Every same-sign trade inside `trade` (|w_i| ≤ |v_i|), excluding zero and `trade` itself. */
function subTrades(trade: Trade): Trade[] {
  let out: Trade[] = [[]];
  for (const q of trade) {
    const steps = Array.from({ length: Math.abs(q) + 1 }, (_, k) => k * Math.sign(q));
    out = out.flatMap((t) => steps.map((s) => [...t, s]));
  }
  return out.filter((t) => t.some((x) => x !== 0) && t.some((x, i) => x !== trade[i]));
}

/** An arbitrage that contains no smaller arbitrage (so it isn't two finds glued together). */
export function isMinimalArbitrage(cards: BoardCard[], trade: Trade): boolean {
  return isArbitrage(cards, trade) && !subTrades(trade).some((t) => isArbitrage(cards, t));
}

export const tradeKey = (t: Trade) => t.map((q) => q || 0).join(",");

/** "Buy Wood at 12, sell 2 Brick at 30 each: +4". */
export function describeTrade(cards: BoardCard[], trade: Trade): string {
  const legs = trade
    .map((q, i) => {
      if (!q) return "";
      const c = cards[i];
      const n = Math.abs(q) > 1 ? `${Math.abs(q)} × ` : "";
      return q > 0 ? `buy ${n}${bundleLabel(c.items)} at ${c.buy}` : `sell ${n}${bundleLabel(c.items)} at ${c.sell}`;
    })
    .filter(Boolean);
  const s = legs.join(", ");
  return `${s[0].toUpperCase()}${s.slice(1)}: +${checkTrade(cards, trade).profit}`;
}

const dot = (b: Bundle, v: number[]) => b[0] * v[0] + b[1] * v[1] + b[2] * v[2];

function randomBundle(rng: RNG, maxCoef: number): Bundle {
  for (;;) {
    const b = [0, 1, 2].map(() => (rng.chance(0.6) ? rng.int(1, maxCoef) : 0)) as Bundle;
    const units = b[0] + b[1] + b[2];
    if (units >= 2 && b.filter(Boolean).length >= 2) return b;
  }
}

export type BoardMeta = {
  values: number[];
  cards: BoardCard[];
  /** Indices of the mispriced cards: one opportunity each. */
  planted: number[];
  plantKinds: PlantKind[];
  /** For each planted card, the trade it was built against (it vs. the single-item cards). */
  plantTrades: Trade[];
};

export function buildBoard(rng: RNG, difficulty: Difficulty): BoardMeta {
  const L = BOARD_LIMITS[difficulty];
  const values = ITEMS.map(() => rng.int(L.value[0], L.value[1]));
  const fair = (b: Bundle) => dot(b, values);
  // Consistent quote: Sell below fair, Buy at or above it. Any flat mix of these loses money.
  const quote = (b: Bundle): BoardCard => {
    const below = rng.int(1, 2);
    const above = rng.int(0, 2);
    return { items: b, sell: fair(b) - below, buy: fair(b) + above };
  };
  const singles: BoardCard[] = [0, 1, 2].map((k) => quote([k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0]));
  const cards: BoardCard[] = [...singles];
  // Signed quantities on the three single cards (indices 0–2) for each plant's trade, plus the plant's own side.
  const plans: { kind: PlantKind; own: 1 | -1; singles: number[] }[] = [];
  const total = rng.int(L.cards[0], L.cards[1]);
  const nPlants = rng.int(L.plants[0], L.plants[1]);

  for (let p = 0; p < nPlants && cards.length < total; p++) {
    const kind = rng.pick<PlantKind>(["cross", "rich-bundle", "cheap-bundle"]);
    const edge = rng.int(L.edge[0], L.edge[1]);
    const spread = rng.int(1, 3);
    const b: Bundle = kind === "cross" ? singles[rng.int(0, 2)].items : randomBundle(rng, L.maxCoef);
    // Rich: Sell above what the parts cost to buy, so sell it and buy the parts. Cheap: the reverse.
    const rich = kind === "rich-bundle" || (kind === "cross" && rng.chance(0.5));
    if (rich) {
      const sell = dot(b, singles.map((c) => c.buy)) + edge;
      cards.push({ items: b, sell, buy: sell + spread });
    } else {
      const buy = dot(b, singles.map((c) => c.sell)) - edge;
      cards.push({ items: b, buy, sell: Math.max(1, buy - spread) });
    }
    plans.push({ kind, own: rich ? -1 : 1, singles: b.map((n) => (rich ? n : -n)) });
  }
  while (cards.length < total) cards.push(quote(rng.chance(0.75) ? randomBundle(rng, L.maxCoef) : singles[rng.int(0, 2)].items));

  const order = rng.shuffle(cards.map((_, i) => i));
  const at = (orig: number) => order.indexOf(orig);
  const plantTrades = plans.map((pl, p) => {
    const t: Trade = new Array(cards.length).fill(0);
    pl.singles.forEach((q, k) => (t[at(k)] = q));
    t[at(3 + p)] = pl.own;
    return t;
  });
  return {
    values,
    cards: order.map((i) => cards[i]),
    planted: plans.map((_, p) => at(3 + p)),
    plantKinds: plans.map((pl) => pl.kind),
    plantTrades,
  };
}

export const orderbooksGenerator: Generator = (rng, difficulty) => {
  const meta = buildBoard(rng, difficulty);
  const { cards, plantTrades } = meta;
  const n = plantTrades.length;
  return {
    prompt: "Find every arbitrage: trades that leave you holding nothing and make money.",
    display: { kind: "board", cards },
    skills: ["order-books", "addition"],
    answerText: n === 0 ? "No arbitrage on this board" : `${n} mispriced quote${n === 1 ? "" : "s"}`,
    solution:
      n === 0
        ? "Every card is priced so that buying one side and selling the other loses money. The right move is to skip the board."
        : plantTrades.map((t) => describeTrade(cards, t)).join(". ") + ".",
    meta,
  };
};

// ── Responses ────────────────────────────────────────────────

export type BoardResponse = { found: Trade[]; wrong: number };

export function encodeBoardResponse(r: BoardResponse): string {
  return JSON.stringify({ f: r.found.map((t) => tradeKey(t)), w: r.wrong });
}

export function decodeBoardResponse(s: string): BoardResponse | null {
  try {
    const o = JSON.parse(s) as { f?: unknown; w?: unknown };
    if (!Array.isArray(o.f) || typeof o.w !== "number") return null;
    return { found: o.f.map((k) => String(k).split(",").map(Number)), wrong: o.w };
  } catch {
    return null;
  }
}

/** Planted cards a trade uses. */
export const claims = (planted: number[], t: Trade) => planted.filter((i) => t[i] !== 0);

/**
 * Re-checks every submitted find. A valid find scores the planted cards it uses
 * that no earlier find claimed. Invalid finds count as wrong submissions.
 */
export function scoreBoard(meta: Pick<BoardMeta, "cards" | "planted">, r: BoardResponse) {
  const { cards, planted } = meta;
  const claimed = new Set<number>();
  let wrong = r.wrong;
  for (const t of r.found) {
    if (t.length !== cards.length || !isMinimalArbitrage(cards, t)) {
      wrong++;
      continue;
    }
    for (const i of claims(planted, t)) claimed.add(i);
  }
  const valid = claimed.size;
  const marks = valid - WRONG_SUBMIT_PENALTY * wrong;
  const outcome: "correct" | "wrong" | "skipped" =
    valid >= planted.length && wrong === 0 ? "correct" : valid === 0 && wrong === 0 ? "skipped" : "wrong";
  return { valid, wrong, marks, outcome };
}
