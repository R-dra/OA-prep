import { describe, expect, it } from "vitest";
import { totalScore } from "../drills/scoring";
import { baselineDistribution, percentile, rankRun, MIN_REAL_SAMPLE } from "../drills/points";

describe("scoring", () => {
  it("applies each rule", () => {
    const o = ["correct", "correct", "wrong", "skipped"] as const;
    expect(totalScore("plus-one", [...o])).toBe(2);
    expect(totalScore("plus-minus", [...o])).toBe(1);
    expect(totalScore("negative-marking", [...o])).toBe(1.75);
  });
});

describe("points", () => {
  it("percentile counts ties as half", () => {
    expect(percentile(5, [1, 5, 9, 10])).toBe(37.5);
  });
  it("baseline is seeded and stable", () => {
    expect(baselineDistribution("x", 10, 2)).toEqual(baselineDistribution("x", 10, 2));
  });
  it("labels baseline-derived points as estimated until enough real runs exist", () => {
    const b = { key: "k", mean: 10, sd: 3 };
    expect(rankRun(10, [], b).estimated).toBe(true);
    const real = Array.from({ length: MIN_REAL_SAMPLE }, (_, i) => i);
    const r = rankRun(15, real, b);
    expect(r.estimated).toBe(false);
    expect(r.points).toBe(Math.round(1000 * (15.5 / MIN_REAL_SAMPLE)));
  });
  it("mean score lands near 500 points", () => {
    const r = rankRun(10, [], { key: "mid", mean: 10, sd: 3 });
    expect(r.points).toBeGreaterThan(420);
    expect(r.points).toBeLessThan(580);
  });
});
