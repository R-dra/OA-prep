import type { RNG } from "../../rng";
import { buildOptions, nearMiss } from "../options";
import type { Difficulty, Generator, SkillTag } from "../types";

export type SequenceRule =
  | { rule: "arithmetic"; start: number; step: number }
  | { rule: "geometric"; start: number; ratio: number }
  | { rule: "quadratic"; start: number; firstDiff: number; secondDiff: number }
  | { rule: "interleaved"; a0: number; da: number; b0: number; db: number }
  | { rule: "squares"; shift: number; offset: number }
  | { rule: "cubes"; shift: number; offset: number }
  | { rule: "fibonacci"; t0: number; t1: number }
  | { rule: "alt-ops"; start: number; add: number; times: number };

export type RuleName = SequenceRule["rule"];

export const SEQUENCE_LIMITS: Record<
  Difficulty,
  { rules: RuleName[]; length: number; maxAbs: number; missingMiddleChance: number }
> = {
  easy: { rules: ["arithmetic", "geometric"], length: 6, maxAbs: 300, missingMiddleChance: 0 },
  medium: {
    rules: ["arithmetic", "geometric", "quadratic", "interleaved", "squares"],
    length: 6,
    maxAbs: 1000,
    missingMiddleChance: 0.3,
  },
  hard: {
    rules: ["quadratic", "interleaved", "squares", "cubes", "fibonacci", "alt-ops", "geometric"],
    length: 7,
    maxAbs: 5000,
    missingMiddleChance: 0.5,
  },
};

/** Builds the terms of a sequence. The answer is just one of these terms. */
export function buildTerms(r: SequenceRule, length: number): number[] {
  const t: number[] = [];
  for (let i = 0; i < length; i++) {
    switch (r.rule) {
      case "arithmetic":
        t.push(r.start + i * r.step);
        break;
      case "geometric":
        t.push(i === 0 ? r.start : t[i - 1] * r.ratio);
        break;
      case "quadratic":
        t.push(i === 0 ? r.start : t[i - 1] + r.firstDiff + (i - 1) * r.secondDiff);
        break;
      case "interleaved":
        t.push(i % 2 === 0 ? r.a0 + (i / 2) * r.da : r.b0 + ((i - 1) / 2) * r.db);
        break;
      case "squares":
        t.push((i + r.shift) * (i + r.shift) + r.offset);
        break;
      case "cubes":
        t.push((i + r.shift) * (i + r.shift) * (i + r.shift) + r.offset);
        break;
      case "fibonacci":
        t.push(i === 0 ? r.t0 : i === 1 ? r.t1 : t[i - 1] + t[i - 2]);
        break;
      case "alt-ops":
        t.push(i === 0 ? r.start : i % 2 === 1 ? t[i - 1] + r.add : t[i - 1] * r.times);
        break;
    }
  }
  return t;
}

const nonZero = (rng: RNG, lo: number, hi: number) => {
  const v = rng.int(lo, hi);
  return rng.chance(0.5) ? v : -v;
};

function randomRule(rng: RNG, name: RuleName, d: Difficulty): SequenceRule {
  switch (name) {
    case "arithmetic":
      return { rule: name, start: rng.int(1, 60), step: nonZero(rng, 2, d === "easy" ? 12 : 25) };
    case "geometric":
      return {
        rule: name,
        start: rng.int(1, d === "easy" ? 5 : 9),
        ratio: d === "hard" ? rng.pick([-3, -2, 2, 3]) : rng.int(2, 3),
      };
    case "quadratic":
      return { rule: name, start: rng.int(1, 40), firstDiff: rng.int(1, 9), secondDiff: nonZero(rng, 1, 6) };
    case "interleaved":
      return { rule: name, a0: rng.int(1, 40), da: nonZero(rng, 2, 9), b0: rng.int(1, 60), db: nonZero(rng, 2, 12) };
    case "squares":
      return { rule: name, shift: rng.int(1, 8), offset: rng.int(-5, 5) };
    case "cubes":
      return { rule: name, shift: rng.int(1, 4), offset: rng.int(-3, 3) };
    case "fibonacci":
      return { rule: name, t0: rng.int(1, 9), t1: rng.int(2, 12) };
    case "alt-ops":
      return { rule: name, start: rng.int(1, 9), add: rng.int(1, 6), times: rng.int(2, 3) };
  }
}

const SKILL: Record<RuleName, SkillTag> = {
  arithmetic: "sequences-arithmetic",
  geometric: "sequences-geometric",
  quadratic: "sequences-composite",
  interleaved: "sequences-composite",
  squares: "sequences-composite",
  cubes: "sequences-composite",
  fibonacci: "sequences-composite",
  "alt-ops": "sequences-composite",
};

function describe(r: SequenceRule): string {
  switch (r.rule) {
    case "arithmetic":
      return `Add ${r.step} each time.`;
    case "geometric":
      return `Multiply by ${r.ratio} each time.`;
    case "quadratic":
      return `The gaps change by ${r.secondDiff} each step (gaps: ${r.firstDiff}, ${r.firstDiff + r.secondDiff}, ${r.firstDiff + 2 * r.secondDiff}, …).`;
    case "interleaved":
      return `Two sequences take turns: odd positions add ${r.da}, even positions add ${r.db}.`;
    case "squares":
      return `Square numbers from ${r.shift}² onwards, ${r.offset >= 0 ? "plus" : "minus"} ${Math.abs(r.offset)}.`;
    case "cubes":
      return `Cube numbers from ${r.shift}³ onwards, ${r.offset >= 0 ? "plus" : "minus"} ${Math.abs(r.offset)}.`;
    case "fibonacci":
      return "Each term is the sum of the two before it.";
    case "alt-ops":
      return `Alternate: add ${r.add}, then multiply by ${r.times}.`;
  }
}

export const numberSequencesGenerator: Generator = (rng, difficulty) => {
  const L = SEQUENCE_LIMITS[difficulty];
  let rule: SequenceRule;
  let terms: number[];
  let tries = 0;
  // Re-draw until every term fits the difficulty's range (and the sequence isn't constant).
  do {
    if (++tries > 200) throw new Error("numberSequences: could not build a sequence in range");
    rule = randomRule(rng, rng.pick(L.rules), difficulty);
    terms = buildTerms(rule, L.length);
  } while (terms.some((x) => Math.abs(x) > L.maxAbs) || new Set(terms).size < 3);

  const last = L.length - 1;
  const missingIndex = rng.chance(L.missingMiddleChance) ? rng.int(2, last - 1) : last;
  const ans = terms[missingIndex];
  const shown = terms.map((x, i) => (i === missingIndex ? null : x));

  // Mistake-based distractors.
  const candidates: number[] = [];
  if (missingIndex === last) {
    const p1 = terms[last - 1];
    const p2 = terms[last - 2];
    const p3 = terms[last - 3];
    const lastGap = p1 - p2;
    candidates.push(
      p1 + lastGap, // assumes a constant gap (misses the real rule)
      p1 + lastGap + (lastGap - (p2 - p3)) * 2, // over-applies a changing gap
      ans + lastGap, // one step too far
      p1 - lastGap, // sign error
      p1 + p2, // adds the last two terms (wrong rule)
      ans + 1,
      ans - 1,
    );
  } else {
    const before = terms[missingIndex - 1];
    const after = terms[missingIndex + 1];
    candidates.push(
      Math.round((before + after) / 2), // assumes a straight line through the gap
      before + (before - terms[missingIndex - 2]), // copies the previous gap
      ans + 1,
      ans - 1,
    );
    if (missingIndex + 2 < L.length) candidates.push(after - (terms[missingIndex + 2] - after)); // projects back from the right
  }
  const { options, correctIndex } = buildOptions(
    rng,
    String(ans),
    // An option that already appears in the sequence is an unconvincing distractor.
    candidates.filter((c) => !shown.includes(c)).map(String),
    5,
    (k) => String(nearMiss(ans, Math.max(1, Math.round(Math.abs(ans) / 50)))(k)),
  );

  const display = shown.map((x) => (x === null ? "?" : String(x))).join(", ");
  return {
    prompt: `What number replaces the ? in: ${display}`,
    display: { kind: "sequence", terms: shown },
    skills: [SKILL[rule.rule], "pattern-recognition"],
    answerText: String(ans),
    answerValue: ans,
    options,
    correctIndex,
    solution: `${describe(rule)} Full sequence: ${terms.join(", ")}. So ? = ${ans}.`,
    meta: { ...rule, length: L.length, missingIndex, terms },
  };
};
