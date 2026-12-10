import type { Difficulty, Generator } from "../types";
import { buildTable, rowTotal } from "./tables";

export const TFC_OPTIONS = ["True", "False", "Cannot say"] as const;
export type Verdict = (typeof TFC_OPTIONS)[number];

export type StatementKind =
  | "compare-cell"
  | "total-exceeds"
  | "rose-every-period"
  | "highest-in-col"
  | "pct-claim"
  | "outside-period"
  | "missing-fact";

export const DS_LIMITS: Record<Difficulty, { rows: number; kinds: StatementKind[] }> = {
  easy: { rows: 3, kinds: ["compare-cell", "highest-in-col", "outside-period", "missing-fact"] },
  medium: { rows: 4, kinds: ["compare-cell", "total-exceeds", "highest-in-col", "rose-every-period", "outside-period", "missing-fact"] },
  hard: { rows: 5, kinds: ["compare-cell", "total-exceeds", "rose-every-period", "pct-claim", "outside-period", "missing-fact"] },
};

const CANNOT_SAY: StatementKind[] = ["outside-period", "missing-fact"];

export const dataStatementsGenerator: Generator = (rng, difficulty) => {
  const L = DS_LIMITS[difficulty];
  const { table, theme } = buildTable(rng, L.rows);
  const n = table.rows.length;
  const cols = table.cols;
  // Aim for an even split of True / False / Cannot say.
  const target: Verdict = rng.pick(TFC_OPTIONS);
  const kinds = L.kinds.filter((k) => (target === "Cannot say") === CANNOT_SAY.includes(k));
  const kind = rng.pick(kinds);
  const want = target === "True";
  const r = rng.int(0, n - 1);
  const row = table.rows[r];
  let statement = "";
  let verdict: Verdict = target;
  let why = "";
  const meta: Record<string, unknown> = { kind, table, r };

  switch (kind) {
    case "compare-cell": {
      const c = rng.int(0, cols.length - 1);
      let r2 = (r + rng.int(1, n - 1)) % n;
      let [a, b] = [r, r2];
      if (table.values[a][c] === table.values[b][c]) {
        r2 = table.values.findIndex((v, i) => i !== r && v[c] !== table.values[r][c]);
        b = r2 === -1 ? b : r2;
      }
      if (table.values[a][c] > table.values[b][c] !== want) [a, b] = [b, a];
      statement = `${table.rows[a]} had higher ${theme.measure} than ${table.rows[b]} in ${cols[c]}.`;
      verdict = table.values[a][c] > table.values[b][c] ? "True" : "False";
      why = `${table.rows[a]}: ${table.values[a][c]}, ${table.rows[b]}: ${table.values[b][c]}.`;
      Object.assign(meta, { a, b, c });
      break;
    }
    case "total-exceeds": {
      const total = rowTotal(table, r);
      const delta = rng.int(2, Math.max(3, Math.round(total * 0.05)));
      const threshold = want ? total - delta : total + delta;
      statement = `${row}'s total ${theme.measure} across ${cols[0]}–${cols.at(-1)} was more than ${threshold} ${theme.unit}.`;
      verdict = total > threshold ? "True" : "False";
      why = `${table.values[r].join(" + ")} = ${total}.`;
      Object.assign(meta, { threshold });
      break;
    }
    case "rose-every-period": {
      // Pick a row whose pattern matches the target if one exists.
      const rising = (i: number) => table.values[i].every((x, j) => j === 0 || x > table.values[i][j - 1]);
      const pickRow = table.values.findIndex((_, i) => rising(i) === want);
      const rr = pickRow === -1 ? r : pickRow;
      statement = `${table.rows[rr]}'s ${theme.measure} rose in every period shown.`;
      verdict = rising(rr) ? "True" : "False";
      why = `${table.rows[rr]}: ${table.values[rr].join(" → ")}.`;
      meta.r = rr;
      break;
    }
    case "highest-in-col": {
      const c = rng.int(0, cols.length - 1);
      const colVals = table.values.map((v) => v[c]);
      const max = Math.max(...colVals);
      const leaders = colVals.flatMap((x, i) => (x === max ? [i] : []));
      const others = colVals.flatMap((x, i) => (x !== max ? [i] : []));
      const rr = want && leaders.length === 1 ? leaders[0] : others.length ? rng.pick(others) : r;
      statement = `${table.rows[rr]} had the highest ${theme.measure} of any ${theme.rowHeader.toLowerCase()} in ${cols[c]}.`;
      verdict = colVals[rr] === max && leaders.length === 1 ? "True" : "False";
      why = `${cols[c]} values: ${table.rows.map((name, i) => `${name} ${colVals[i]}`).join(", ")}.`;
      Object.assign(meta, { c, r: rr });
      break;
    }
    case "pct-claim": {
      const c1 = rng.int(0, cols.length - 2);
      const c2 = rng.int(c1 + 1, cols.length - 1);
      const [x, y] = [table.values[r][c1], table.values[r][c2]];
      const change = ((y - x) / x) * 100;
      const p = want ? Math.floor(change) - rng.int(1, 4) : Math.ceil(change) + rng.int(1, 4);
      const claim = p >= 0 ? `rose by more than ${p}%` : `fell by less than ${-p}%`;
      statement = `${row}'s ${theme.measure} ${claim} between ${cols[c1]} and ${cols[c2]}.`;
      verdict = change > p ? "True" : "False";
      why = `(${y} − ${x}) ÷ ${x} = ${change.toFixed(1)}%.`;
      Object.assign(meta, { c1, c2, p });
      break;
    }
    case "outside-period": {
      const c = rng.int(0, cols.length - 1);
      statement = `${row} had higher ${theme.measure} in ${theme.outsideCol} than in ${cols[c]}.`;
      verdict = "Cannot say";
      why = `The table doesn't cover ${theme.outsideCol}.`;
      break;
    }
    case "missing-fact": {
      const fact = rng.pick(theme.missingFacts);
      let r2 = (r + rng.int(1, n - 1)) % n;
      if (r2 === r) r2 = (r + 1) % n;
      statement = `${row} ${fact} than ${table.rows[r2]}.`.replace("made a profit than", "made a bigger profit than");
      verdict = "Cannot say";
      why = `The table only shows ${theme.measure}, so it can't tell you which ${theme.rowHeader.toLowerCase()} ${fact}.`;
      break;
    }
  }

  const correctIndex = TFC_OPTIONS.indexOf(verdict);
  return {
    prompt: statement,
    display: { kind: "table", table },
    skills: ["table-reading", "verbal-logic"],
    answerText: verdict,
    options: [...TFC_OPTIONS],
    correctIndex,
    solution: `${verdict}. ${why}`,
    meta: { ...meta, verdict },
  };
};
