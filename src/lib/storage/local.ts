import { DEFAULT_PREFS, type Prefs, type ProgressStore, type RunFilter, type RunRecord } from "./types";

/** Minimal key/value backend: window.localStorage in the browser, a Map in tests. */
export interface KeyValue {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function memoryKV(): KeyValue {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

const PREFIX = "oaprep:v1:";
const RUNS = `${PREFIX}runs`;
const PREFS = `${PREFIX}prefs`;
/** Oldest runs are dropped past this, to stay well inside localStorage quotas. */
export const MAX_STORED_RUNS = 2000;

function readJson<T>(kv: KeyValue, key: string, fallback: T): T {
  try {
    const raw = kv.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function createLocalStore(kv: KeyValue): ProgressStore {
  const allRuns = () => readJson<RunRecord[]>(kv, RUNS, []);
  return {
    async saveRun(run) {
      const runs = allRuns().filter((r) => r.id !== run.id);
      runs.push(run);
      kv.setItem(RUNS, JSON.stringify(runs.slice(-MAX_STORED_RUNS)));
    },
    async getRun(id) {
      return allRuns().find((r) => r.id === id) ?? null;
    },
    async listRuns(filter: RunFilter = {}) {
      return allRuns().filter(
        (r) =>
          (!filter.drillSlug || r.drillSlug === filter.drillSlug) &&
          (!filter.formatId || r.formatId === filter.formatId) &&
          (!filter.mode || r.mode === filter.mode),
      );
    },
    async getPrefs() {
      return { ...DEFAULT_PREFS, ...readJson<Partial<Prefs>>(kv, PREFS, {}) };
    },
    async setPrefs(patch) {
      const next = { ...(await this.getPrefs()), ...patch };
      kv.setItem(PREFS, JSON.stringify(next));
      return next;
    },
    async clearAll() {
      kv.removeItem(RUNS);
      kv.removeItem(PREFS);
    },
  };
}
