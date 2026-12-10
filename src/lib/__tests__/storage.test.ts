import { describe, expect, it } from "vitest";
import { createLocalStore, memoryKV } from "../storage/local";
import type { RunRecord } from "../storage/types";

const run = (id: string, drillSlug = "mental-maths"): RunRecord => ({
  version: 1,
  id,
  drillSlug,
  formatId: "free-60",
  formatLabel: "Free 60 s",
  difficulty: "medium",
  mode: "ranked",
  seed: "abc",
  startedAt: "2026-12-10T00:00:00.000Z",
  durationMs: 60000,
  scoring: "plus-one",
  score: 12,
  answers: [],
});

describe("local store", () => {
  it("saves, fetches and filters runs", async () => {
    const s = createLocalStore(memoryKV());
    await s.saveRun(run("a"));
    await s.saveRun(run("b", "probability"));
    expect((await s.getRun("a"))?.score).toBe(12);
    expect(await s.listRuns({ drillSlug: "probability" })).toHaveLength(1);
    expect(await s.getRun("missing")).toBeNull();
  });
  it("merges prefs with defaults", async () => {
    const s = createLocalStore(memoryKV());
    expect((await s.getPrefs()).instantFeedback).toBe(false);
    await s.setPrefs({ instantFeedback: true });
    expect((await s.getPrefs()).instantFeedback).toBe(true);
  });
  it("survives corrupt data", async () => {
    const kv = memoryKV();
    kv.setItem("oaprep:v1:runs", "{not json");
    expect(await createLocalStore(kv).listRuns()).toEqual([]);
  });
});
