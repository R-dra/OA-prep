/**
 * Sequence puzzle families (from Rudra's "Sequence puzzle families" doc, 2026-12-11).
 *
 * Eight procedural families. Every term is computed with exact fractions, so
 * answers like 9/2 are exact, and terms are always shown in lowest terms
 * (an integer can be a disguised fraction, and vice versa). Each family also
 * writes a three-step hint ladder for the explanation.
 *
 * The doc's lateral bucket (letter counts, digit segments) is deliberately not
 * generated: it can't be made procedural without trivia.
 */
import type { RNG } from "../../rng";
import { add, div, frac, fracToString, gcd, mul, sub, toNumber, type Fraction } from "../../fraction";
import { buildOptions } from "../options";
import type { Difficulty, Question } from "../types";

export type FamilyName = "polynomial" | "op-cycle" | "drifting" | "interleaved" | "linear" | "multiplicative" | "fraction" | "mixed-exponential";

export const FAMILY_LABEL: Record<FamilyName, string> = {
  polynomial: "Polynomial",
  "op-cycle": "Repeating operation cycle",
  drifting: "Drifting operations",
  interleaved: "Interleaved sequences",
  linear: "Linear recurrence",
  multiplicative: "Multiplicative",
  fraction: "Fraction sequence",
  "mixed-exponential": "Mixed exponential",
};

export const FAMILY_LIMITS: Record<"medium" | "hard", { families: FamilyName[]; maxAbs: number; maxDen: number; maxPeriod: number }> = {
  medium: { families: ["polynomial", "op-cycle", "interleaved", "linear"], maxAbs: 1000, maxDen: 12, maxPeriod: 2 },
  hard: {
    families: ["polynomial", "op-cycle", "drifting", "interleaved", "linear", "multiplicative", "fraction", "mixed-exponential"],
    maxAbs: 5000,
    maxDen: 40,
    maxPeriod: 4,
  },
};

export type Op = { kind: "×" | "÷" | "+" | "−"; k: number };
export const applyOp = (x: Fraction, o: Op): Fraction =>
  o.kind === "×" ? mul(x, frac(o.k)) : o.kind === "÷" ? div(x, frac(o.k)) : o.kind === "+" ? add(x, frac(o.k)) : sub(x, frac(o.k));
const opText = (o: Op) => `${o.kind}${o.k}`;

/** Family parameters, stored in question meta so tests can recompute the answer independently. */
export type FamilyParams =
  | {
      family: "polynomial";
      kind: "square-diffs" | "triangular-diffs" | "cubic";
      start: number;
      shift: number;
      offset: number;
      c3?: number;
      c2?: number;
      c1?: number;
    }
  | { family: "op-cycle"; start: number; ops: Op[] }
  | { family: "drifting"; start: Fraction; m0: Fraction; dm: Fraction; c0: number; dc: number }
  | { family: "interleaved"; a: Sub; b: Sub; shown: 7 | 8 }
  | { family: "linear"; opening: Fraction | null; s0: Fraction; s1: Fraction; p: number; q: number }
  | { family: "multiplicative"; s0: number; s1: number }
  | { family: "fraction"; kind: "staggered" | "linear-ratio" | "power-ratio"; n0: number; dn: number; d0: number; dd: number; power?: number }
  | { family: "mixed-exponential"; start: number; r: number; s: number; beta: number; gamma: number };

/** One strand of an interleaved sequence. "fraction" strands have arithmetic numerators and denominators. */
export type Sub =
  | { kind: "arith"; start: number; step: number }
  | { kind: "growing"; start: number; firstGap: number; gapStep: number }
  | { kind: "fraction"; n0: number; dn: number; d0: number; dd: number };

export const T = (n: number) => (n * (n + 1)) / 2;

export function subTerm(s: Sub, k: number): Fraction {
  switch (s.kind) {
    case "arith":
      return frac(s.start + k * s.step);
    case "growing":
      return frac(s.start + k * s.firstGap + (s.gapStep * k * (k - 1)) / 2);
    case "fraction":
      return frac(s.n0 + k * s.dn, s.d0 + k * s.dd);
  }
}

/** Raw (uncancelled) numerator/denominator for the fraction family, used by the hint ladder. */
export function rawFraction(p: Extract<FamilyParams, { family: "fraction" }>, k: number): [number, number] {
  switch (p.kind) {
    case "staggered":
      return [p.n0 + p.dn * Math.floor(k / 2), p.d0 + p.dd * Math.ceil(k / 2)];
    case "linear-ratio":
      return [p.n0 + p.dn * k, p.d0 + p.dd * k];
    case "power-ratio":
      return [(k + p.n0) ** (p.power ?? 2), p.d0 + p.dd * k];
  }
}

/** All terms of a family sequence, by its recurrence. */
export function familyTerms(p: FamilyParams, length: number): Fraction[] {
  const t: Fraction[] = [];
  for (let i = 0; i < length; i++) {
    switch (p.family) {
      case "polynomial": {
        if (p.kind === "cubic") {
          t.push(frac((p.c3 ?? 0) * i ** 3 + (p.c2 ?? 0) * i ** 2 + (p.c1 ?? 0) * i + p.start));
          break;
        }
        if (i === 0) t.push(frac(p.start));
        else {
          const j = i - 1 + p.shift;
          const d = (p.kind === "square-diffs" ? j * j : T(j)) + p.offset;
          t.push(add(t[i - 1], frac(d)));
        }
        break;
      }
      case "op-cycle":
        t.push(i === 0 ? frac(p.start) : applyOp(t[i - 1], p.ops[(i - 1) % p.ops.length]));
        break;
      case "drifting": {
        if (i === 0) t.push(p.start);
        else {
          const n = i - 1;
          const m = add(p.m0, mul(p.dm, frac(n)));
          t.push(add(mul(m, t[i - 1]), frac(p.c0 + n * p.dc)));
        }
        break;
      }
      case "interleaved":
        t.push(i % 2 === 0 ? subTerm(p.a, i / 2) : subTerm(p.b, (i - 1) / 2));
        break;
      case "linear": {
        const seeds = p.opening ? [p.opening, p.s0, p.s1] : [p.s0, p.s1];
        if (i < seeds.length) t.push(seeds[i]);
        else t.push(add(mul(frac(p.p), t[i - 1]), mul(frac(p.q), t[i - 2])));
        break;
      }
      case "multiplicative":
        if (i === 0) t.push(frac(p.s0));
        else if (i === 1) t.push(frac(p.s1));
        // Step 2 multiplies, step 3 divides, and so on.
        else t.push(i % 2 === 0 ? mul(t[i - 2], t[i - 1]) : div(t[i - 2], t[i - 1]));
        break;
      case "fraction": {
        const [n, d] = rawFraction(p, i);
        t.push(frac(n, d));
        break;
      }
      case "mixed-exponential":
        // a(n+1) = r·a(n) + γ + β·s^(n+1), with n counted from 0.
        t.push(i === 0 ? frac(p.start) : add(mul(frac(p.r), t[i - 1]), frac(p.gamma + p.beta * p.s ** i)));
        break;
    }
  }
  return t;
}

/** How many terms are shown before the one you find. Cycles show at least two full periods. */
export function shownCount(p: FamilyParams): number {
  if (p.family === "op-cycle") return Math.max(6, 2 * p.ops.length + 1);
  if (p.family === "interleaved") return p.shown;
  if (p.family === "linear" && p.opening) return 7;
  return 6;
}

const fs = fracToString;
const list = (xs: Fraction[]) => xs.map(fs).join(", ");
const signed = (n: number) => (n >= 0 ? `+ ${n}` : `− ${-n}`);

const nonZero = (rng: RNG, lo: number, hi: number) => (rng.chance(0.5) ? 1 : -1) * rng.int(lo, hi);

function randomSub(rng: RNG, kind: Sub["kind"]): Sub {
  switch (kind) {
    case "arith":
      return { kind, start: rng.int(1, 30), step: nonZero(rng, 1, 9) };
    case "growing":
      return { kind, start: rng.int(1, 30), firstGap: rng.int(0, 4), gapStep: rng.int(1, 3) };
    case "fraction":
      return { kind, n0: rng.int(1, 15), dn: rng.int(2, 9), d0: rng.int(2, 7), dd: rng.int(1, 4) };
  }
}

function randomOps(rng: RNG, period: number): Op[] {
  for (;;) {
    const ops: Op[] = Array.from({ length: period }, () => {
      const kind = rng.pick(["×", "×", "÷", "+", "+", "−"] as const);
      return { kind, k: kind === "×" || kind === "÷" ? rng.int(2, 4) : rng.int(1, 10) };
    });
    const scaling = ops.some((o) => o.kind === "×" || o.kind === "÷");
    const additive = ops.some((o) => o.kind === "+" || o.kind === "−");
    // A cycle of only + and − is just arithmetic, and only × and ÷ is just geometric.
    if (scaling && additive) return ops;
  }
}

export function randomFamily(rng: RNG, family: FamilyName, d: "medium" | "hard"): FamilyParams {
  switch (family) {
    case "polynomial": {
      const kind = d === "medium" ? rng.pick(["square-diffs", "triangular-diffs"] as const) : rng.pick(["square-diffs", "triangular-diffs", "cubic"] as const);
      if (kind === "cubic") return { family, kind, start: rng.int(-10, 10), shift: 0, offset: 0, c3: rng.int(1, 2), c2: rng.int(-3, 3), c1: rng.int(-5, 5) };
      return { family, kind, start: rng.int(-12, 20), shift: rng.int(1, 3), offset: rng.int(-2, 2) };
    }
    case "op-cycle":
      return { family, start: rng.int(1, 9), ops: randomOps(rng, rng.int(2, FAMILY_LIMITS[d].maxPeriod)) };
    case "drifting": {
      const v = rng.int(0, 2);
      if (v === 0) {
        // Multipliers count down to ×1 (×6, ×5, …): the answer repeats the last term.
        return { family, start: frac(rng.int(1, 3)), m0: frac(6), dm: frac(-1), c0: 0, dc: 0 };
      }
      if (v === 1) {
        // ×1/2, ×2/2, ×3/2, … plus 0, 1, 2, …
        return { family, start: frac(2 * rng.int(2, 5)), m0: frac(1, 2), dm: frac(1, 2), c0: rng.int(-1, 1), dc: 1 };
      }
      // Constant multiplier, growing addition: ×2 + 1, ×2 + 2, …
      return { family, start: frac(rng.int(1, 6)), m0: frac(2), dm: frac(0), c0: rng.int(1, 3), dc: rng.int(1, 3) };
    }
    case "interleaved": {
      const kinds: Sub["kind"][] = d === "medium" ? ["arith", "growing"] : ["arith", "growing", "fraction"];
      const a = randomSub(rng, rng.pick(kinds));
      let b = randomSub(rng, rng.pick(kinds));
      // At least one strand must be more than a plain arithmetic step.
      if (a.kind === "arith" && b.kind === "arith") b = randomSub(rng, "growing");
      // 7 or 8 shown terms, so the answer can be either strand's turn.
      return { family, a, b, shown: rng.pick([7, 8] as const) };
    }
    case "linear": {
      const [p, q] = rng.pick<[number, number]>(
        d === "medium"
          ? [
              [1, 1],
              [2, 1],
              [1, 2],
            ]
          : [
              [1, 1],
              [2, 1],
              [1, 2],
              [1, 3],
              [3, 1],
              [2, 2],
            ],
      );
      // Lucas-style or Pell-style starts; on hard, sometimes a fractional seed (k/q) or an opening term outside the rule.
      const fractional = d === "hard" && q > 1 && rng.chance(0.3);
      const s0 = fractional ? frac(rng.int(1, q - 1 + q), q) : frac(rng.int(1, 5));
      const s1 = frac(rng.int(1, 6));
      const opening = d === "hard" && !fractional && rng.chance(0.3) ? frac(rng.int(1, 9)) : null;
      return { family, opening, s0, s1, p, q };
    }
    case "multiplicative": {
      const s0 = rng.int(2, 6);
      let s1 = rng.int(2, 6);
      if (s1 === s0) s1 = s0 === 6 ? 5 : s0 + 1;
      return { family, s0, s1 };
    }
    case "fraction": {
      const kind = rng.pick(["staggered", "linear-ratio", "power-ratio"] as const);
      if (kind === "staggered") return { family, kind, n0: rng.int(1, 9), dn: rng.int(1, 3), d0: rng.int(2, 6), dd: rng.int(1, 3) };
      if (kind === "linear-ratio") return { family, kind, n0: rng.int(2, 9), dn: 1, d0: rng.int(2, 8), dd: 2 };
      return { family, kind, n0: 1, dn: 0, d0: rng.int(1, 3), dd: rng.int(1, 3), power: rng.pick([2, 3]) };
    }
    case "mixed-exponential": {
      const r = rng.int(2, 3);
      const s = r === 2 ? 3 : 2;
      return { family, start: rng.int(1, 4), r, s, beta: nonZero(rng, 1, 2), gamma: rng.int(-5, 5) };
    }
  }
}

/** Typical-mistake answers for each family, plus the hint ladder and rule text. */
function explain(p: FamilyParams, t: Fraction[], shown: number): { ladder: [string, string, string]; rule: string; mistakes: Fraction[] } {
  const last = t[shown - 1];
  const prev = t[shown - 2];
  const ans = t[shown];
  const gaps = t.slice(1, shown).map((x, i) => sub(x, t[i]));
  const lastGap = gaps[gaps.length - 1];
  // "Same gap again" is a natural slip for additive-looking families only.
  const additive = p.family === "polynomial" || p.family === "op-cycle" || p.family === "drifting" || p.family === "linear" || p.family === "mixed-exponential";
  const mistakes: Fraction[] = additive ? [add(last, lastGap)] : [];
  switch (p.family) {
    case "polynomial": {
      const second = gaps.slice(1).map((g, i) => sub(g, gaps[i]));
      mistakes.push(add(last, add(lastGap, second[second.length - 1])), add(ans, frac(1)), sub(ans, frac(1)));
      const named =
        p.kind === "square-diffs" ? "square numbers" : p.kind === "triangular-diffs" ? "triangular numbers" : "a pattern whose third differences are constant";
      const nextGap = sub(ans, last);
      return {
        ladder: [
          "Write the differences between neighbouring terms.",
          `The differences are ${list(gaps)}.${p.kind === "cubic" ? " Take differences again, twice." : ` Compare them with ${named}.`}`,
          `They follow ${named}${p.offset ? ` (${signed(p.offset)})` : ""}, so the next difference is ${fs(nextGap)}.`,
        ],
        rule: `Differences follow ${named}${p.offset ? `, ${signed(p.offset)}` : ""}. ? = ${fs(last)} + ${fs(nextGap)} = ${fs(ans)}.`,
        mistakes,
      };
    }
    case "op-cycle": {
      const n = p.ops.length;
      const k = (shown - 1) % n;
      mistakes.push(applyOp(last, p.ops[(k + 1) % n]), applyOp(last, p.ops[(k + n - 1) % n]), applyOp(prev, p.ops[k]));
      const steps = Array.from({ length: shown - 1 }, (_, i) => opText(p.ops[i % n])).join(", ");
      return {
        ladder: [
          "Look at how each term turns into the next: add, subtract, multiply or divide?",
          `The steps so far: ${steps}.`,
          `The cycle ${p.ops.map(opText).join(", ")} repeats every ${n} steps, so the next step is ${opText(p.ops[k])}.`,
        ],
        rule: `Repeating cycle ${p.ops.map(opText).join(", ")}. ? = ${fs(last)} ${opText(p.ops[k])} = ${fs(ans)}.`,
        mistakes,
      };
    }
    case "drifting": {
      const n = shown - 1;
      const m = add(p.m0, mul(p.dm, frac(n)));
      const mPrev = add(p.m0, mul(p.dm, frac(n - 1)));
      const c = p.c0 + n * p.dc;
      mistakes.push(add(mul(mPrev, last), frac(c)), add(mul(m, last), frac(c - p.dc)), add(mul(add(m, p.dm), last), frac(c + p.dc)));
      const ms = Array.from({ length: shown }, (_, i) => fs(add(p.m0, mul(p.dm, frac(i)))));
      const cs = Array.from({ length: shown }, (_, i) => p.c0 + i * p.dc);
      const hasC = cs.some((x) => x !== 0);
      return {
        ladder: [
          "Compare each term with the one before. Is it a multiple of it, plus or minus something?",
          `The multipliers are ×${ms.slice(0, -1).join(", ×")}${hasC ? `, and the amounts added are ${cs.slice(0, -1).join(", ")}` : ""}.`,
          `${
            p.dm.n === 0
              ? `The multiplier stays ×${fs(p.m0)} while the amount added grows by ${p.dc}`
              : hasC
                ? "Both change by the same amount each step"
                : "The multiplier drops by 1 each step"
          }, so the next step is ×${fs(m)}${hasC ? ` ${signed(c)}` : ""}.`,
        ],
        rule: `Each step is ×(multiplier)${hasC ? " + (amount)" : ""}, and ${p.dm.n === 0 ? "the amount" : hasC ? "both" : "the multiplier"} changes steadily. ? = ${fs(last)} × ${fs(m)}${hasC ? ` ${signed(c)}` : ""} = ${fs(ans)}.${
          m.n === m.d ? " A ×1 step repeats the term, and that's a valid answer." : ""
        }`,
        mistakes,
      };
    }
    case "interleaved": {
      const odd = t.filter((_, i) => i % 2 === 0 && i < shown);
      const even = t.filter((_, i) => i % 2 === 1 && i < shown);
      const mine = shown % 2 === 0 ? p.a : p.b;
      const other = shown % 2 === 0 ? p.b : p.a;
      const kMine = Math.floor(shown / 2);
      const kOther = shown % 2 === 0 ? Math.floor(shown / 2) - 1 : Math.floor(shown / 2);
      mistakes.push(subTerm(other, kOther + 1), subTerm(mine, kMine + 1), subTerm(mine, kMine - 1));
      return {
        ladder: [
          "The terms jump back and forth, so split them into two sequences.",
          `1st, 3rd, 5th, …: ${list(odd)}. 2nd, 4th, 6th, …: ${list(even)}.`,
          `The missing term is the ${shown % 2 === 0 ? "odd" : "even"} positions' turn. Continue that sequence.`,
        ],
        rule: `Two sequences take turns. ? is the next ${shown % 2 === 0 ? "odd-position" : "even-position"} term: ${fs(ans)}.`,
        mistakes,
      };
    }
    case "linear": {
      mistakes.push(add(mul(frac(p.q), last), mul(frac(p.p), prev)), add(last, prev), add(add(last, prev), t[shown - 3]));
      const what = `${p.p === 1 ? "" : `${p.p} × `}previous + ${p.q === 1 ? "" : `${p.q} × `}the one before`;
      return {
        ladder: [
          "Try combining the two previous terms.",
          "Is each term a multiple of the previous one plus a multiple of the one before?",
          `Each term = ${what}.${p.opening ? " The first term is just a starter and doesn't follow the rule." : ""}`,
        ],
        rule: `Each term = ${what}. ? = ${p.p === 1 ? "" : `${p.p} × `}${fs(last)} + ${p.q === 1 ? "" : `${p.q} × `}${fs(prev)} = ${fs(ans)}.`,
        mistakes,
      };
    }
    case "multiplicative": {
      const multiply = shown % 2 === 0;
      mistakes.push(multiply ? div(prev, last) : mul(prev, last), div(last, prev), div(frac(1), ans));
      return {
        ladder: [
          "The terms jump up and down and turn into fractions: try multiplying and dividing neighbours.",
          `${fs(t[2])} = ${fs(t[0])} × ${fs(t[1])}, then ${fs(t[3])} = ${fs(t[1])} ÷ ${fs(t[2])}.`,
          "The steps alternate: (two back) × (previous), then (two back) ÷ (previous). These rules loop, so repeats are normal.",
        ],
        rule: `Alternate (two back) × (previous) and (two back) ÷ (previous). ? = ${fs(prev)} ${multiply ? "×" : "÷"} ${fs(last)} = ${fs(ans)}.`,
        mistakes,
      };
    }
    case "fraction": {
      const raw = Array.from({ length: shown + 1 }, (_, i) => rawFraction(p, i));
      const [an, ad] = raw[shown];
      const [ln, ld] = raw[shown - 1];
      mistakes.push(frac(an, ld), frac(ln, ad), frac(ad, an), frac(an + (p.dn || 1), ad));
      return {
        ladder: [
          "Treat numerators and denominators as two separate sequences. Some terms may have been cancelled.",
          `Un-cancelled, the terms are ${raw
            .slice(0, shown)
            .map(([n, d]) => `${n}/${d}`)
            .join(", ")}.`,
          `Numerators: ${raw
            .slice(0, shown)
            .map((r) => r[0])
            .join(", ")}. Denominators: ${raw
            .slice(0, shown)
            .map((r) => r[1])
            .join(", ")}. Continue both.`,
        ],
        rule: `Numerators and denominators follow their own rules. ? = ${an}/${ad}${gcd(an, ad) > 1 ? ` = ${fs(frac(an, ad))}` : ""}.`,
        mistakes,
      };
    }
    case "mixed-exponential": {
      const n = shown - 1;
      mistakes.push(
        add(mul(frac(p.r), last), frac(p.gamma)),
        add(mul(frac(p.r), last), frac(p.gamma - p.beta * p.s ** (n + 1))),
        add(mul(frac(p.r), last), frac(p.gamma + p.beta * p.s ** n)),
      );
      const left = t.slice(1, shown).map((x, i) => sub(x, mul(frac(p.r), t[i])));
      return {
        ladder: [
          `The terms grow by roughly ×${p.r}. Compare each term with ${p.r} × the previous one.`,
          `What's left over each time: ${list(left)}.`,
          `The leftovers are ${p.gamma} ${p.beta > 0 ? "+" : "−"} ${Math.abs(p.beta) === 1 ? "" : `${Math.abs(p.beta)} × `}${p.s}^n: a constant plus powers of ${p.s}.`,
        ],
        rule: `Each term = ${p.r} × previous ${signed(p.gamma)} ${p.beta > 0 ? "+" : "−"} ${Math.abs(p.beta) === 1 ? "" : `${Math.abs(p.beta)}·`}${p.s}^n. ? = ${fs(ans)}.`,
        mistakes,
      };
    }
  }
}

const okFraction = (x: Fraction, maxAbs: number, maxDen: number) => Math.abs(toNumber(x)) <= maxAbs && x.d <= maxDen;

/** A sequence question from one of the families. */
export function familyQuestion(rng: RNG, difficulty: Difficulty, only?: FamilyName): Question {
  const d = difficulty === "hard" ? "hard" : "medium";
  const L = FAMILY_LIMITS[d];
  for (let tries = 0; tries < 300; tries++) {
    const name = only ?? rng.pick(L.families);
    const p = randomFamily(rng, name, d);
    const shown = shownCount(p);
    let t: Fraction[];
    try {
      t = familyTerms(p, shown + 1);
    } catch {
      continue; // e.g. a division by zero
    }
    if (!t.every((x) => okFraction(x, L.maxAbs, L.maxDen))) continue;
    if (new Set(t.map(fs)).size < 3) continue;
    const ans = t[shown];
    const shownTerms = t.slice(0, shown).map(fs);
    const { ladder, rule, mistakes } = explain(p, t, shown);
    const fallback = (k: number) => {
      const c = fs(add(ans, frac(k % 2 ? Math.ceil(k / 2) : -Math.ceil(k / 2), ans.d)));
      return shownTerms.includes(c) ? "" : c;
    };
    const { options, correctIndex } = buildOptions(
      rng,
      fs(ans),
      // A distractor that already appears in the sequence is unconvincing, unless the answer repeats one too.
      mistakes
        .filter((m) => okFraction(m, L.maxAbs * 10, L.maxDen * 4))
        .map(fs)
        .filter((m) => !shownTerms.includes(m)),
      5,
      fallback,
    );
    return {
      prompt: `What comes next: ${shownTerms.join(", ")}, ?`,
      display: { kind: "sequence", terms: [...shownTerms, null] },
      skills: ["sequences-composite", "pattern-recognition"],
      answerText: fs(ans),
      options,
      correctIndex,
      solution: `Hint 1: ${ladder[0]}\nHint 2: ${ladder[1]}\nHint 3: ${ladder[2]}\n${rule} (${FAMILY_LABEL[name]}.) Full sequence: ${list(t)}.`,
      meta: { ...p, shown, missingIndex: shown, length: shown + 1, terms: t.map(fs) },
    };
  }
  throw new Error(`sequenceFamilies: could not build a ${only ?? "family"} sequence in range`);
}
