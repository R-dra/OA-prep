import { describe, expect, it } from "vitest";
import { getDrill } from "../drills/registry";
import { resolveDrill } from "../drills/types";
import { questionAt, shareText } from "../drills/run";
import { initRunner, remainingMs, runnerReducer, type RunnerState } from "../drills/runnerState";
import { ordinal, parseTyped } from "../format";

const mm = getDrill("mental-maths")!;

function start(formatId: string, mode: "practice" | "ranked" = "practice", instantFeedback = false): RunnerState {
  return initRunner({ drill: resolveDrill(mm, formatId), seed: "s1", mode, instantFeedback, startedAt: 0 });
}

describe("runner state machine", () => {
  it("grades MCQ answers and finishes after the question count", () => {
    let s = start("50-in-5");
    for (let i = 0; i < 50; i++) {
      const q = questionAt(s.drill, s.seed, s.index);
      s = runnerReducer(s, { type: "answer", response: String(q.correctIndex), now: i * 1000 + 500 });
    }
    expect(s.status).toBe("done");
    expect(s.answers.every((a) => a.outcome === "correct")).toBe(true);
  });

  it("grades typed answers", () => {
    let s = start("free-60");
    const q = questionAt(s.drill, s.seed, 0);
    s = runnerReducer(s, { type: "answer", response: q.answerText, now: 1000 });
    s = runnerReducer(s, { type: "answer", response: "-999999", now: 2000 });
    expect(s.answers.map((a) => a.outcome)).toEqual(["correct", "wrong"]);
    expect(s.answers[1].timeMs).toBe(1000);
  });

  it("ends when the total clock runs out", () => {
    let s = start("free-30");
    s = runnerReducer(s, { type: "tick", now: 29_900 });
    expect(s.status).toBe("running");
    expect(remainingMs(s)).toBe(100);
    s = runnerReducer(s, { type: "tick", now: 30_000 });
    expect(s.status).toBe("done");
  });

  it("ranked mode never shows instant feedback", () => {
    const s = start("free-60", "ranked", true);
    expect(s.instantFeedback).toBe(false);
    const after = runnerReducer(s, { type: "answer", response: "1", now: 100 });
    expect(after.feedback).toBeNull();
    expect(after.index).toBe(1);
  });

  it("practice feedback holds on wrong answers until continue, auto-advances on correct", () => {
    let s = start("free-60", "practice", true);
    s = runnerReducer(s, { type: "answer", response: "-999999", now: 100 });
    expect(s.feedback?.outcome).toBe("wrong");
    s = runnerReducer(s, { type: "tick", now: 5000 });
    expect(s.index).toBe(0);
    s = runnerReducer(s, { type: "continue", now: 5100 });
    expect(s.index).toBe(1);
    const q = questionAt(s.drill, s.seed, 1);
    s = runnerReducer(s, { type: "answer", response: q.answerText, now: 6000 });
    s = runnerReducer(s, { type: "tick", now: 6500 });
    expect(s.index).toBe(2);
  });

  it("share text pads fixed-length runs with unanswered squares", () => {
    const text = shareText(
      { version: 1, id: "x", drillSlug: "mental-maths", formatId: "50-in-5", formatLabel: "50 in 5", difficulty: "medium", mode: "practice", seed: "s", startedAt: "", durationMs: 0, scoring: "plus-one", score: 1, answers: [{ index: 0, response: "0", outcome: "correct", timeMs: 1000, skills: [] }] },
      "Mental Maths",
      12,
    );
    expect(text.split("\n").slice(2)).toEqual(["🟩⬛⬛⬛⬛⬛⬛⬛⬛⬛", "⬛⬛"]);
  });
});

describe("format helpers", () => {
  it("parses typed numbers", () => {
    expect(parseTyped("1,234")).toBe(1234);
    expect(parseTyped("-3.5")).toBe(-3.5);
    expect(parseTyped("abc")).toBeNull();
  });
  it("ordinals", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 100].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "100th"]);
  });
});

describe("typed suffixes", () => {
  it("parses k / m / bn and exponents", () => {
    expect(parseTyped("12k")).toBe(12000);
    expect(parseTyped("3.5m")).toBe(3_500_000);
    expect(parseTyped("2bn")).toBe(2e9);
    expect(parseTyped("4e6")).toBe(4e6);
    expect(parseTyped("£1,200")).toBe(1200);
  });
});

describe("arbitrage board drafts", () => {
  it("counts finds on the board in progress when the clock runs out", async () => {
    const { encodeBoardResponse } = await import("../drills/generators/orderbooks");
    const ob = resolveDrill(getDrill("orderbooks")!, "standard");
    let s = initRunner({ drill: ob, seed: "draft", mode: "practice", instantFeedback: false, startedAt: 0 });
    const q = questionAt(ob, "draft", 0);
    const arbs = (q.meta as { plantTrades: number[][] }).plantTrades;
    s = runnerReducer(s, { type: "draft", response: encodeBoardResponse({ found: arbs.slice(0, 1), wrong: 0 }) });
    s = runnerReducer(s, { type: "tick", now: ob.timing.seconds * 1000 + 1 });
    expect(s.status).toBe("done");
    expect(s.answers).toHaveLength(1);
    expect(s.answers[0].marks).toBe(arbs.length ? 1 : 0);
  });
});
