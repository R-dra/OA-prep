import { describe, expect, it } from "vitest";
import { FIGURE_LIMITS, figureKey, figureSeriesGenerator, MAX_DOTS, SHAPES, type Figure, type FigureRules } from "../drills/generators/figureSeries";
import { LOGICAL_ITEMS, SJT_ITEMS, VERBAL_ITEMS, VERBAL_PASSAGES } from "../drills/generators/content";
import { TFC_OPTIONS } from "../drills/generators/dataStatements";
import { getDrill } from "../drills/registry";
import { grade, questionAt } from "../drills/run";
import { rankMarks } from "../drills/scoring";
import { DIFFICULTIES, resolveDrill } from "../drills/types";
import { checkMcqShape, sample } from "./helpers";

/** Step-by-step simulation, independent of panelAt's closed form. */
function simulate(start: Figure, rules: FigureRules, steps: number): Figure {
  let f = { ...start };
  for (let i = 0; i < steps; i++) {
    f = {
      marker: (f.marker + (rules.move ?? 0) + 80) % 8,
      angle: (f.angle + (rules.rotate ?? 0) + 3600) % 360,
      dots: f.dots + (rules.count ?? 0),
      centre: SHAPES[(SHAPES.indexOf(f.centre) + (rules.cycle ?? 0)) % 4],
      filled: rules.fill ? !f.filled : f.filled,
    };
  }
  return f;
}

describe("Figure Series generator", () => {
  for (const d of DIFFICULTIES) {
    const qs = sample(figureSeriesGenerator, d);
    it(`${d}: answer equals a step-by-step simulation of the rules`, () => {
      for (const q of qs) {
        const m = q.meta as { start: Figure; rules: FigureRules; answerIndex: number };
        expect(q.answerText).toBe(figureKey(simulate(m.start, m.rules, m.answerIndex)));
        if (q.display.kind !== "figures") throw new Error("expected figures");
        q.display.frames.forEach((f, i) => expect(figureKey(f)).toBe(figureKey(simulate(m.start, m.rules, i))));
      }
    });
    it(`${d}: exactly one option is correct and none repeat`, () => {
      for (const q of qs) {
        checkMcqShape(q);
        const m = q.meta as { start: Figure; rules: FigureRules; answerIndex: number };
        expect(q.options!.filter((o) => o === figureKey(simulate(m.start, m.rules, m.answerIndex)))).toHaveLength(1);
      }
    });
    it(`${d}: uses the right number of rules and keeps dots in range`, () => {
      for (const q of qs) {
        const m = q.meta as { start: Figure; rules: FigureRules; answerIndex: number };
        expect(Object.keys(m.rules)).toHaveLength(FIGURE_LIMITS[d].rules);
        for (let i = 0; i <= m.answerIndex; i++) {
          const dots = simulate(m.start, m.rules, i).dots;
          expect(dots).toBeGreaterThanOrEqual(0);
          expect(dots).toBeLessThanOrEqual(MAX_DOTS);
        }
      }
    });
  }
});

describe("hand-written content", () => {
  it("logical items: unique ids, a valid answer, explanation, distinct options", () => {
    expect(new Set(LOGICAL_ITEMS.map((i) => i.id)).size).toBe(LOGICAL_ITEMS.length);
    for (const it of LOGICAL_ITEMS) {
      expect(it.answer).toBeGreaterThanOrEqual(0);
      expect(it.answer).toBeLessThan(it.options.length);
      expect(new Set(it.options).size).toBe(it.options.length);
      expect(it.explanation.length).toBeGreaterThan(20);
    }
  });
  it("verbal items: point at a passage and use True / False / Cannot say", () => {
    for (const it of VERBAL_ITEMS) {
      expect(VERBAL_PASSAGES.some((p) => p.id === it.passage)).toBe(true);
      expect(TFC_OPTIONS).toContain(it.answer);
      expect(it.explanation.length).toBeGreaterThan(20);
    }
  });
  it("SJT items: four responses and a key that is a permutation of them", () => {
    for (const it of SJT_ITEMS) {
      expect(it.responses).toHaveLength(4);
      expect([...it.key].sort()).toEqual([0, 1, 2, 3]);
      expect(it.explanation.length).toBeGreaterThan(20);
    }
  });
  it("a run deals every item once before repeating", () => {
    for (const slug of ["logical-statements", "verbal-statements", "situational-judgement"]) {
      const drill = resolveDrill(getDrill(slug)!);
      const n = slug === "logical-statements" ? LOGICAL_ITEMS.length : slug === "verbal-statements" ? VERBAL_ITEMS.length : SJT_ITEMS.length;
      const ids = Array.from({ length: n }, (_, i) => (questionAt(drill, "deal", i).meta as { id: string }).id);
      expect(new Set(ids).size, slug).toBe(n);
    }
  });
});

describe("rank scoring", () => {
  it("scores 1 for the key, 0 for the reverse, partial in between", () => {
    expect(rankMarks([0, 1, 2, 3], [0, 1, 2, 3])).toEqual({ outcome: "correct", marks: 1 });
    expect(rankMarks([3, 2, 1, 0], [0, 1, 2, 3]).marks).toBe(0);
    expect(rankMarks([1, 0, 2, 3], [0, 1, 2, 3])).toEqual({ outcome: "correct", marks: 0.75 });
    expect(rankMarks([0, 0, 1, 2], [0, 1, 2, 3]).outcome).toBe("wrong");
  });
  it("grades a typed ranking through the runner", () => {
    const drill = resolveDrill(getDrill("situational-judgement")!);
    const q = questionAt(drill, "s", 0);
    expect(grade(q, drill, q.rankKey!.join(",")).marks).toBe(1);
  });
});
