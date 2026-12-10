import logical from "../../../../content/logical-statements.json";
import verbal from "../../../../content/verbal-statements.json";
import sjt from "../../../../content/situational-judgement.json";
import { createRng, type RNG } from "../../rng";
import type { Generator, GeneratorContext } from "../types";
import { TFC_OPTIONS } from "./dataStatements";

export type LogicalItem = { id: string; premises: string[]; question: string; options: string[]; answer: number; explanation: string };
export type VerbalPassage = { id: string; title: string; text: string };
export type VerbalItem = { id: string; passage: string; statement: string; answer: (typeof TFC_OPTIONS)[number]; explanation: string };
export type SjtItem = { id: string; scenario: string; responses: string[]; key: number[]; explanation: string };

export const LOGICAL_ITEMS = logical.items as LogicalItem[];
export const VERBAL_PASSAGES = verbal.passages as VerbalPassage[];
export const VERBAL_ITEMS = verbal.items as VerbalItem[];
export const SJT_ITEMS = sjt.items as SjtItem[];

/**
 * Hand-written items are dealt from a per-run shuffle, so a run shows each
 * item once before any repeats. Falls back to a random pick without a seed.
 */
function deal<T>(rng: RNG, items: T[], ctx: GeneratorContext | undefined, name: string): T {
  if (ctx?.seed === undefined || ctx.index === undefined) return rng.pick(items);
  const order = createRng(`${name}:${ctx.seed}`).shuffle(items);
  return order[ctx.index % order.length];
}

export const logicalStatementsGenerator: Generator = (rng, _d, ctx) => {
  const it = deal(rng, LOGICAL_ITEMS, ctx, "logical");
  return {
    prompt: `${it.premises.join(" ")} ${it.question}`,
    display: { kind: "premises", premises: it.premises, question: it.question },
    skills: ["verbal-logic"],
    answerText: it.options[it.answer],
    options: it.options,
    correctIndex: it.answer,
    solution: it.explanation,
    meta: { id: it.id },
  };
};

export const verbalStatementsGenerator: Generator = (rng, _d, ctx) => {
  const it = deal(rng, VERBAL_ITEMS, ctx, "verbal");
  const p = VERBAL_PASSAGES.find((x) => x.id === it.passage)!;
  return {
    prompt: it.statement,
    display: { kind: "passage", title: p.title, text: p.text, statement: it.statement },
    skills: ["verbal-logic"],
    answerText: it.answer,
    options: [...TFC_OPTIONS],
    correctIndex: TFC_OPTIONS.indexOf(it.answer),
    solution: it.explanation,
    meta: { id: it.id },
  };
};

export const situationalJudgementGenerator: Generator = (rng, _d, ctx) => {
  const it = deal(rng, SJT_ITEMS, ctx, "sjt");
  const letters = (order: number[]) => order.map((i) => "ABCD"[i]).join(" > ");
  return {
    prompt: it.scenario,
    display: { kind: "scenario", scenario: it.scenario, responses: it.responses },
    skills: ["judgement"],
    answerText: letters(it.key),
    rankKey: it.key,
    solution: it.explanation,
    meta: { id: it.id },
  };
};
