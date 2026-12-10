import { describe, expect, it } from "vitest";
import {
  balloonPayout,
  BALLOONS,
  burstPoints,
  DIGIT_MAX,
  DIGIT_START,
  digitSequence,
  expectedPayout,
  FLANKER_TRIALS,
  flankerRow,
  flankerTrials,
  fmtPence,
  initialSpan,
  MAX_PUMPS,
  median,
  MIN_HUMAN_RT_MS,
  nextSpan,
  REACTION_DELAY,
  REACTION_FAIL_MS,
  REACTION_TRIALS,
  reactionDelays,
  reactionScore,
  SEQ_GRID,
  sequenceCells,
  switchAnswer,
  switchScore,
  switchTrials,
  visualLevel,
} from "../games/logic";
import { rankRun } from "../drills/points";
import { DRILLS } from "../drills/registry";

const SEEDS = ["a", "b", "c", "seed-42", "zzz"];

describe("Reaction time", () => {
  it("delays are seeded and within limits", () => {
    for (const s of SEEDS) {
      const d = reactionDelays(s);
      expect(d).toEqual(reactionDelays(s));
      expect(d).toHaveLength(REACTION_TRIALS);
      for (const x of d) expect(x >= REACTION_DELAY.min && x <= REACTION_DELAY.max).toBe(true);
    }
  });
  it("scores the median of valid tries", () => {
    expect(median([300, 200, 250])).toBe(250);
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(reactionScore([250, 260, 240, 270, null, 50, 255, 265])).toBe(Math.round(median([250, 260, 240, 270, 255, 265])));
  });
  it("anticipations don't count and too few valid tries fail", () => {
    expect(reactionScore([MIN_HUMAN_RT_MS - 1, 50, 60, 70, 300, null, null, null])).toBe(REACTION_FAIL_MS);
  });
});

describe("Digit span", () => {
  it("sequences have the right length, digits only, no immediate repeats", () => {
    for (const s of SEEDS)
      for (let len = DIGIT_START; len <= DIGIT_MAX; len++) {
        const q = digitSequence(s, len, len);
        expect(q).toMatch(/^\d+$/);
        expect(q).toHaveLength(len);
        for (let i = 1; i < q.length; i++) expect(q[i]).not.toBe(q[i - 1]);
      }
  });
  it("grows on success, allows one retry, ends on the second miss", () => {
    let s = initialSpan();
    s = nextSpan(s, true);
    expect(s).toMatchObject({ length: DIGIT_START + 1, best: DIGIT_START, over: false });
    s = nextSpan(s, false);
    expect(s).toMatchObject({ length: DIGIT_START + 1, missesAtLength: 1, over: false });
    s = nextSpan(s, true);
    expect(s).toMatchObject({ length: DIGIT_START + 2, missesAtLength: 0, best: DIGIT_START + 1 });
    s = nextSpan(nextSpan(s, false), false);
    expect(s.over).toBe(true);
    expect(s.best).toBe(DIGIT_START + 1);
  });
  it("stops at the maximum length", () => {
    let s = initialSpan();
    while (!s.over) s = nextSpan(s, true);
    expect(s.best).toBe(DIGIT_MAX);
  });
});

describe("Sequence and visual memory", () => {
  it("sequence cells are in the grid with no back-to-back repeats", () => {
    for (const s of SEEDS) {
      const c = sequenceCells(s);
      expect(c).toEqual(sequenceCells(s));
      for (let i = 0; i < c.length; i++) {
        expect(c[i] >= 0 && c[i] < SEQ_GRID).toBe(true);
        if (i) expect(c[i]).not.toBe(c[i - 1]);
      }
    }
  });
  it("visual levels have distinct in-grid tiles and never fill the grid", () => {
    for (const s of SEEDS)
      for (let level = 1; level <= 30; level++) {
        const { size, cells } = visualLevel(s, level, 0);
        expect(new Set(cells).size).toBe(cells.length);
        expect(cells.length).toBe(Math.min(level + 2, size * size - 1));
        for (const c of cells) expect(c >= 0 && c < size * size).toBe(true);
      }
  });
});

describe("Risk balloons", () => {
  it("burst points are seeded and in range", () => {
    for (const s of SEEDS) {
      const b = burstPoints(s);
      expect(b).toHaveLength(BALLOONS);
      for (const x of b) expect(x >= 1 && x <= MAX_PUMPS).toBe(true);
    }
  });
  it("pays only when banked before the burst", () => {
    expect(balloonPayout(10, 11)).toBe(50);
    expect(balloonPayout(11, 11)).toBe(0);
    expect(balloonPayout(0, 5)).toBe(0);
  });
  it("expected payout matches brute force and peaks at half the maximum", () => {
    for (let k = 0; k <= MAX_PUMPS; k++) {
      let total = 0;
      for (let burst = 1; burst <= MAX_PUMPS; burst++) total += balloonPayout(k, burst);
      expect(expectedPayout(k)).toBeCloseTo(total / MAX_PUMPS, 10);
    }
    const best = Array.from({ length: MAX_PUMPS + 1 }, (_, k) => k).reduce((a, k) => (expectedPayout(k) > expectedPayout(a) ? k : a), 0);
    expect(best).toBe(MAX_PUMPS / 2);
  });
  it("formats pence", () => {
    expect(fmtPence(40)).toBe("40p");
    expect(fmtPence(135)).toBe("£1.35");
  });
});

describe("Arrow flanker", () => {
  it("is balanced across congruence and direction", () => {
    for (const s of SEEDS) {
      const t = flankerTrials(s);
      expect(t).toHaveLength(FLANKER_TRIALS);
      for (const congruent of [true, false])
        for (const dir of ["left", "right"]) expect(t.filter((x) => x.congruent === congruent && x.dir === dir)).toHaveLength(FLANKER_TRIALS / 4);
    }
  });
  it("draws the middle arrow in the trial's direction", () => {
    expect(flankerRow({ dir: "left", congruent: true })).toBe("←←←←←");
    expect(flankerRow({ dir: "left", congruent: false })).toBe("→→←→→");
    expect(flankerRow({ dir: "right", congruent: false })).toBe("←←→←←");
  });
});

describe("Task switching", () => {
  it("answers follow the active rule", () => {
    for (const t of switchTrials("x")) {
      const expected = t.task === "number" ? [2, 4, 6, 8].includes(t.digit) : ["A", "E", "I", "U"].includes(t.letter);
      expect(switchAnswer(t)).toBe(expected);
    }
  });
  it("score is correct minus wrong, floored at zero", () => {
    const o = (outcome: string) => ({ outcome });
    expect(switchScore([o("correct"), o("correct"), o("wrong")])).toBe(1);
    expect(switchScore([o("wrong"), o("wrong")])).toBe(0);
  });
});

describe("Game registry and ranking", () => {
  it("every game has a unique id and is in the cognitive category", () => {
    const games = DRILLS.filter((d) => d.game);
    expect(games).toHaveLength(7);
    expect(new Set(games.map((g) => g.game!.id)).size).toBe(7);
    for (const g of games) expect(g.category).toBe("cognitive-games");
  });
  it("lower-is-better flips the percentile", () => {
    const base = { key: "rt", mean: 280, sd: 45 };
    const fast = rankRun(200, [], { ...base, lowerIsBetter: true });
    const slow = rankRun(400, [], { ...base, lowerIsBetter: true });
    expect(fast.points).toBeGreaterThan(900);
    expect(slow.points).toBeLessThan(100);
  });
});
