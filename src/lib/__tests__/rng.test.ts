import { describe, expect, it } from "vitest";
import { createRng, questionRng } from "../rng";

describe("seeded RNG", () => {
  it("is deterministic for a seed", () => {
    const a = createRng("daily-2026-12-10");
    const b = createRng("daily-2026-12-10");
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });
  it("differs across seeds", () => {
    expect(createRng("a").next()).not.toBe(createRng("b").next());
  });
  it("int() stays within inclusive bounds and hits both ends", () => {
    const r = createRng("bounds");
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const v = r.int(3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
      seen.add(v);
    }
    expect([...seen].sort()).toEqual([3, 4, 5, 6, 7]);
  });
  it("shuffle keeps every element", () => {
    const r = createRng("shuffle");
    expect(r.shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it("question streams are independent of run length", () => {
    expect(questionRng("run", 7).next()).toBe(questionRng("run", 7).next());
    expect(questionRng("run", 7).next()).not.toBe(questionRng("run", 8).next());
  });
});
