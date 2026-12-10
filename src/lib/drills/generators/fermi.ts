import fermiContent from "../../../../content/fermi.json";
import { createRng, type RNG } from "../../rng";
import { fmt, fmtCompact } from "../../format";
import type { Difficulty, Generator } from "../types";

export type FermiFactor = {
  label: string;
  /** The model assumption: the reference value in "own assumptions" mode. */
  value: number;
  min: number;
  max: number;
  /** -1 means divide by this factor. */
  power?: 1 | -1;
  /** Value is a percentage (multiply by value / 100). */
  percent?: boolean;
  integer?: boolean;
};

export type FermiScenario = {
  id: string;
  title: string;
  question: string;
  unit: string;
  factors: FermiFactor[];
  constant?: number;
  constantNote?: string;
};

export const FERMI_SCENARIOS = fermiContent.scenarios as FermiScenario[];

export type FermiVariant = "given" | "own";

/** Significant figures of the generated givens, by difficulty. */
export const FERMI_SIG_FIGS: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };

/** In "own assumptions" mode, being within this factor of the reference counts as correct. */
export const OWN_ASSUMPTIONS_FACTOR = 3;

/** The chain: product of factors (dividing where power is −1), times the scenario's constant. */
export function evaluate(s: FermiScenario, values: number[]): number {
  return s.factors.reduce((acc, f, i) => {
    const v = f.percent ? values[i] / 100 : values[i];
    return f.power === -1 ? acc / v : acc * v;
  }, s.constant ?? 1);
}

function draw(rng: RNG, f: FermiFactor, sf: number): number {
  if (f.min === f.max) return f.min;
  const x = f.min + rng.next() * (f.max - f.min);
  if (f.integer) return Math.max(1, Math.round(Number(x.toPrecision(Math.max(sf, 2)))));
  return Number(x.toPrecision(sf));
}

const showValue = (f: FermiFactor, v: number) => (f.percent ? `${fmt(v, 2)}%` : Math.abs(v) >= 10000 ? fmtCompact(v) : fmt(v, 4));

/** Scenario for question `index`: a per-run shuffle, so a run doesn't repeat scenarios until all 40 are used. */
function pickScenario(rng: RNG, seed?: string, index?: number): FermiScenario {
  if (seed === undefined || index === undefined) return rng.pick(FERMI_SCENARIOS);
  const order = createRng(`fermi-order:${seed}`).shuffle(FERMI_SCENARIOS);
  return order[index % order.length];
}

export const fermiGenerator: Generator = (rng, difficulty, ctx) => {
  const variant: FermiVariant = ctx?.variant === "own" ? "own" : "given";
  const s = pickScenario(rng, ctx?.seed, ctx?.index);
  const constantLine = s.constant !== undefined && s.constantNote ? [s.constantNote] : [];

  if (variant === "own") {
    const reference = evaluate(s, s.factors.map((f) => f.value));
    const ref = fmtCompact(Number(reference.toPrecision(2)));
    const chain = s.factors.map((f) => `${f.power === -1 ? "÷" : "×"} ${f.label.toLowerCase()} ≈ ${showValue(f, f.value)}`);
    return {
      prompt: s.question,
      display: { kind: "givens", lines: [], question: s.question },
      skills: ["estimation"],
      answerText: ref,
      answerValue: reference,
      logFactor: OWN_ASSUMPTIONS_FACTOR,
      unit: s.unit,
      solution: `One reasonable chain: ${chain.join(" ").replace(/^× /, "")}${s.constantNote ? ` (${s.constantNote})` : ""} ≈ ${ref} ${s.unit}. Other sensible assumptions give different answers; within ${OWN_ASSUMPTIONS_FACTOR}× of this counts as correct.`,
      meta: { variant, id: s.id, values: s.factors.map((f) => f.value) },
    };
  }

  const sf = FERMI_SIG_FIGS[difficulty];
  const values = s.factors.map((f) => draw(rng, f, sf));
  const answer = evaluate(s, values);
  const answerText = fmtCompact(Number(answer.toPrecision(3)));
  const lines = [...s.factors.map((f, i) => `${f.label}: ${showValue(f, values[i])}`), ...constantLine];
  const working = s.factors.map((f, i) => `${i === 0 ? "" : f.power === -1 ? "÷ " : "× "}${showValue(f, values[i])}`).join(" ");
  return {
    prompt: `${lines.join(". ")}. ${s.question}`,
    display: { kind: "givens", lines, question: s.question },
    skills: ["estimation", "multiplication"],
    answerText,
    answerValue: answer,
    unit: s.unit,
    solution: `${working}${s.constant !== undefined ? ` × ${fmtCompact(s.constant)}` : ""} ≈ ${answerText} ${s.unit} (exactly ${fmt(answer, 2)}). Within 2× counts as correct; each factor of 10 off costs a full mark.`,
    meta: { variant, id: s.id, values },
  };
};
