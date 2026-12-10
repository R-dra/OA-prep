import { describe, expect, it } from "vitest";
import { evaluate, FERMI_SCENARIOS, FERMI_SIG_FIGS, fermiGenerator, OWN_ASSUMPTIONS_FACTOR } from "../drills/generators/fermi";
import { getDrill } from "../drills/registry";
import { questionAt } from "../drills/run";
import { logMarks } from "../drills/scoring";
import { DIFFICULTIES, resolveDrill } from "../drills/types";
import { questionRng } from "../rng";

/** Independent evaluation: logs, so it shares no arithmetic path with `evaluate`. */
function viaLogs(id: string, values: number[]): number {
  const s = FERMI_SCENARIOS.find((x) => x.id === id)!;
  let log = Math.log10(s.constant ?? 1);
  s.factors.forEach((f, i) => {
    const v = f.percent ? values[i] / 100 : values[i];
    log += (f.power === -1 ? -1 : 1) * Math.log10(v);
  });
  return 10 ** log;
}

describe("Fermi content", () => {
  it("has about 40 scenarios with unique ids", () => {
    expect(FERMI_SCENARIOS.length).toBeGreaterThanOrEqual(38);
    expect(new Set(FERMI_SCENARIOS.map((s) => s.id)).size).toBe(FERMI_SCENARIOS.length);
  });
  it("every model assumption lies inside its range and every factor is positive", () => {
    for (const s of FERMI_SCENARIOS) {
      expect(s.factors.length, s.id).toBeGreaterThanOrEqual(2);
      for (const f of s.factors) {
        expect(f.min, `${s.id}: ${f.label}`).toBeGreaterThan(0);
        expect(f.value).toBeGreaterThanOrEqual(f.min);
        expect(f.value).toBeLessThanOrEqual(f.max);
        if (f.percent) expect(f.max).toBeLessThanOrEqual(100);
      }
    }
  });
  it("reference answers are sensible (between 1 and 10^16)", () => {
    for (const s of FERMI_SCENARIOS) {
      const r = evaluate(s, s.factors.map((f) => f.value));
      expect(r, s.id).toBeGreaterThan(1);
      expect(r).toBeLessThan(1e16);
    }
  });
});

describe("Fermi generator: given numbers", () => {
  for (const d of DIFFICULTIES) {
    const qs = Array.from({ length: 400 }, (_, i) => fermiGenerator(questionRng(`f-${d}`, i), d, { variant: "given" }));
    it(`${d}: answer equals the chain of the shown numbers`, () => {
      for (const q of qs) {
        const m = q.meta as { id: string; values: number[] };
        expect(q.answerValue! / viaLogs(m.id, m.values)).toBeCloseTo(1, 9);
      }
    });
    it(`${d}: numbers stay in range at the difficulty's significant figures`, () => {
      for (const q of qs) {
        const m = q.meta as { id: string; values: number[] };
        const s = FERMI_SCENARIOS.find((x) => x.id === m.id)!;
        s.factors.forEach((f, i) => {
          const v = m.values[i];
          // Rounding to few significant figures can step just outside [min, max].
          expect(v).toBeGreaterThanOrEqual(Number(f.min.toPrecision(1)) * 0.5);
          expect(v).toBeLessThanOrEqual(f.max * 1.5);
          if (f.min !== f.max && !f.integer) expect(Number(v.toPrecision(FERMI_SIG_FIGS[d]))).toBe(v);
        });
      }
    });
  }
});

describe("Fermi generator: your own assumptions", () => {
  const fermi = getDrill("fermi-estimation")!;
  const own = resolveDrill(fermi, "own");
  it("uses longer timers than given-numbers mode", () => {
    expect(own.timing.seconds).toBeGreaterThan(resolveDrill(fermi, "given").timing.seconds);
  });
  it("reference answer is the chain of the model assumptions, with no givens shown", () => {
    for (let i = 0; i < 40; i++) {
      const q = questionAt(own, "own-run", i);
      const m = q.meta as { id: string; values: number[] };
      const s = FERMI_SCENARIOS.find((x) => x.id === m.id)!;
      expect(m.values).toEqual(s.factors.map((f) => f.value));
      expect(q.answerValue! / viaLogs(m.id, m.values)).toBeCloseTo(1, 9);
      expect(q.display.kind === "givens" && q.display.lines.length).toBe(0);
      expect(q.logFactor).toBe(OWN_ASSUMPTIONS_FACTOR);
    }
  });
  it("a run doesn't repeat a scenario until all have been used", () => {
    const ids = Array.from({ length: FERMI_SCENARIOS.length }, (_, i) => (questionAt(own, "no-repeat", i).meta as { id: string }).id);
    expect(new Set(ids).size).toBe(FERMI_SCENARIOS.length);
  });
});

describe("log scoring", () => {
  it("scores by orders of magnitude, with an adjustable 'correct' band", () => {
    expect(logMarks(1000, 1000)).toEqual({ outcome: "correct", marks: 1 });
    expect(logMarks(1900, 1000).outcome).toBe("correct");
    expect(logMarks(2900, 1000).outcome).toBe("wrong");
    expect(logMarks(2900, 1000, 3).outcome).toBe("correct");
    expect(logMarks(10_000, 1000)).toEqual({ outcome: "wrong", marks: 0 });
    expect(logMarks(3162.2776601683795, 1000).marks).toBeCloseTo(0.5, 3);
  });
});
