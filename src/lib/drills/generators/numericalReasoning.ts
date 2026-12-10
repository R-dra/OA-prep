import { fmt } from "../../format";
import { buildOptions } from "../options";
import type { Difficulty, Generator, SkillTag } from "../types";
import { buildTable, colTotal, rowTotal } from "./tables";

export type NrKind = "pct-change" | "share" | "ratio" | "average" | "projection";

export const NR_LIMITS: Record<Difficulty, { kinds: NrKind[]; rows: number; chartChance: number }> = {
  easy: { kinds: ["pct-change", "share", "average"], rows: 3, chartChance: 0.3 },
  medium: { kinds: ["pct-change", "share", "ratio", "average", "projection"], rows: 4, chartChance: 0.4 },
  hard: { kinds: ["pct-change", "share", "ratio", "projection"], rows: 5, chartChance: 0.5 },
};

const pct = (x: number) => `${fmt(Number(x.toFixed(1)), 1)}%`;
const dp = (x: number, places: number) => fmt(Number(x.toFixed(places)), places);

export const numericalReasoningGenerator: Generator = (rng, difficulty) => {
  const L = NR_LIMITS[difficulty];
  const { table, theme } = buildTable(rng, L.rows);
  const kind = rng.pick(L.kinds);
  const r = rng.int(0, table.rows.length - 1);
  const row = table.rows[r];
  const v = table.values[r];
  const skills: SkillTag[] = ["table-reading"];
  let prompt: string;
  let answer: number;
  let show: (x: number) => string;
  let mistakes: number[];
  let solution: string;
  const meta: Record<string, unknown> = { kind, table, r };

  switch (kind) {
    case "pct-change": {
      // Hard: compare non-adjacent periods.
      const c1 = difficulty === "hard" ? rng.int(0, 1) : rng.int(0, table.cols.length - 2);
      const c2 = difficulty === "hard" ? rng.int(c1 + 2, table.cols.length - 1) : c1 + 1;
      const [a, b] = [v[c1], v[c2]];
      answer = ((b - a) / a) * 100;
      show = pct;
      mistakes = [((b - a) / b) * 100, -answer, (b / a) * 100, b - a, answer + 10];
      prompt = `By what percentage did ${row}'s ${theme.measure} change from ${table.cols[c1]} to ${table.cols[c2]}?`;
      solution = `(${b} − ${a}) ÷ ${a} × 100 = ${pct(answer)}. Divide by the starting value, not the new one.`;
      skills.push("percentages");
      Object.assign(meta, { c1, c2 });
      break;
    }
    case "share": {
      const c = rng.int(0, table.cols.length - 1);
      const total = colTotal(table, c);
      answer = (v[c] / total) * 100;
      show = pct;
      mistakes = [(v[c] / (total - v[c])) * 100, (v[c] / rowTotal(table, r)) * 100, 100 / table.rows.length, answer + 5, answer - 5];
      prompt = `What share of total ${table.cols[c]} ${theme.measure} came from ${row}?`;
      solution = `Total for ${table.cols[c]} = ${table.values.map((x) => x[c]).join(" + ")} = ${total}. ${v[c]} ÷ ${total} × 100 = ${pct(answer)}.`;
      skills.push("percentages");
      Object.assign(meta, { c });
      break;
    }
    case "ratio": {
      let r2 = rng.int(0, table.rows.length - 2);
      if (r2 >= r) r2++;
      const [ta, tb] = [rowTotal(table, r), rowTotal(table, r2)];
      answer = ta / tb;
      show = (x) => dp(x, 2);
      const lastCol = table.cols.length - 1;
      mistakes = [tb / ta, v[lastCol] / table.values[r2][lastCol], v[0] / table.values[r2][0], answer + 0.1, answer - 0.1];
      prompt = `What is the ratio of ${row}'s total ${theme.measure} to ${table.rows[r2]}'s, across all periods shown? (to 2 d.p.)`;
      solution = `${row}: ${v.join(" + ")} = ${ta}. ${table.rows[r2]}: ${table.values[r2].join(" + ")} = ${tb}. ${ta} ÷ ${tb} = ${dp(answer, 2)}.`;
      skills.push("division");
      Object.assign(meta, { r2 });
      break;
    }
    case "average": {
      const total = rowTotal(table, r);
      answer = total / v.length;
      show = (x) => dp(x, 1);
      const sorted = [...v].sort((a, b) => a - b);
      mistakes = [total / (v.length - 1), (sorted[1] + sorted[2]) / 2, total / (v.length + 1), answer + 1, answer - 1];
      prompt = `What was ${row}'s average ${theme.measure} per period (${table.cols[0]}–${table.cols.at(-1)})? (${theme.unit})`;
      solution = `(${v.join(" + ")}) ÷ ${v.length} = ${total} ÷ ${v.length} = ${dp(answer, 1)}.`;
      skills.push("addition", "division");
      break;
    }
    case "projection": {
      const g = rng.pick(difficulty === "hard" ? [4, 6, 8, 12, 15] : [5, 10, 20, 25]);
      const base = v.at(-1)!;
      const periods = difficulty === "hard" ? 2 : 1;
      answer = base * (1 + g / 100) ** periods;
      show = (x) => dp(x, 1);
      mistakes = [base * (1 + (g * periods) / 100), base * (g / 100), base + g, base * (1 - g / 100) ** periods, base * (1 + g / 100) ** (periods + 1)];
      const when = periods === 1 ? "the next period" : "each of the next two periods";
      prompt = `If ${row}'s ${theme.measure} grows by ${g}% in ${when} from its ${table.cols.at(-1)} level, what will it be? (${theme.unit})`;
      solution =
        periods === 1
          ? `${base} × ${fmt(1 + g / 100)} = ${dp(answer, 1)}.`
          : `Growth compounds: ${base} × ${fmt(1 + g / 100)}² = ${dp(answer, 1)}. Adding ${g * 2}% in one go would undercount.`;
      skills.push("percentages");
      Object.assign(meta, { g, periods });
      break;
    }
  }

  const step = kind === "ratio" ? 0.01 : 0.1;
  const { options, correctIndex } = buildOptions(
    rng,
    show(answer),
    mistakes.filter((x) => Number.isFinite(x)).map(show),
    5,
    (k) => show(answer + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * step * 3),
  );
  const asChart = rng.chance(L.chartChance);
  return {
    prompt,
    display: asChart ? { kind: "chart", table } : { kind: "table", table },
    skills,
    answerText: show(answer),
    answerValue: answer,
    options,
    correctIndex,
    solution,
    meta,
  };
};
