import { fmt, fmtInt } from "../../format";
import { buildOptions } from "../options";
import type { Difficulty, Generator, SkillTag } from "../types";

export type CaseKind = "breakeven" | "cagr" | "market-size" | "margin" | "payback";

export const CASE_LIMITS: Record<Difficulty, { kinds: CaseKind[]; scale: number }> = {
  easy: { kinds: ["breakeven", "margin", "payback"], scale: 1 },
  medium: { kinds: ["breakeven", "cagr", "market-size", "margin", "payback"], scale: 2 },
  hard: { kinds: ["breakeven", "cagr", "market-size", "margin"], scale: 3 },
};

export const CAGR_RATES = [5, 10, 20, 25, 50];
const CAGR_DENOMINATOR: Record<number, number> = { 5: 20, 10: 10, 20: 5, 25: 4, 50: 2 };

export const caseMathsGenerator: Generator = (rng, difficulty) => {
  const L = CASE_LIMITS[difficulty];
  const kind = rng.pick(L.kinds);
  let prompt = "";
  let answer = 0;
  let show = (x: number) => fmt(x, 2);
  let mistakes: number[] = [];
  let solution = "";
  let meta: Record<string, unknown> = { kind };
  const skills: SkillTag[] = ["business-maths"];

  switch (kind) {
    case "breakeven": {
      const price = rng.int(4, 20 * L.scale) * 5;
      const variable = rng.int(1, price / 5 - 1) * 5;
      const units = rng.int(2, 40) * (L.scale >= 2 ? 500 : 100);
      const fixed = units * (price - variable);
      answer = units;
      show = (x) => fmtInt(x);
      mistakes = [fixed / price, fixed / variable, fixed / (price + variable), units * 10, units / 10];
      prompt = `A product sells for £${price} and costs £${variable} per unit to make. Fixed costs are £${fmtInt(fixed)}. How many units are needed to break even?`;
      solution = `Contribution per unit = £${price} − £${variable} = £${price - variable}. Breakeven = £${fmtInt(fixed)} ÷ £${price - variable} = ${fmtInt(units)} units.`;
      meta = { kind, price, variable, fixed };
      skills.push("division");
      break;
    }
    case "cagr": {
      const g = rng.pick(CAGR_RATES);
      const years = rng.int(2, L.scale >= 3 ? 3 : 2);
      // (1 + g) = 21/20, 11/10, 6/5, 5/4 or 3/2: start at a multiple of den^years so the end value is whole.
      const den = CAGR_DENOMINATOR[g];
      const start = rng.int(1, 9) * den ** years;
      const end = (start / den ** years) * Math.round(den * (1 + g / 100)) ** years;
      answer = g;
      show = (x) => `${fmt(x, 1)}%`;
      const total = (end / start - 1) * 100;
      mistakes = [total / years, total, g + 5, g - 5, ((end - start) / end) * 100];
      prompt = `Revenue grew from £${fmtInt(start)}k to £${fmtInt(end)}k over ${years} years. What was the compound annual growth rate?`;
      solution = `£${fmtInt(end)}k ÷ £${fmtInt(start)}k = ${fmt(end / start, 4)} = ${fmt(1 + g / 100)}^${years}, so the annual rate is ${g}%. Dividing total growth (${fmt(total, 1)}%) by ${years} ignores compounding.`;
      meta = { kind, start, end, years };
      skills.push("percentages");
      break;
    }
    case "market-size": {
      const pop = rng.pick([20, 30, 40, 50, 60, 70]); // millions
      const share = rng.pick([5, 10, 20, 25, 40]); // % who buy
      const perYear = rng.pick([2, 4, 6, 12, 24, 52]);
      const price = rng.pick([2, 3, 5, 8, 10, 15, 20]);
      answer = (pop * (share / 100) * perYear * price); // £m
      show = (x) => `£${fmt(x, 1)}m`;
      mistakes = [pop * perYear * price, answer * 10, answer / 10, (pop * (share / 100) * perYear * price) / 12, pop * (share / 100) * price];
      prompt = `A country has ${pop}m people. ${share}% buy the product, ${perYear} times a year, at £${price} each. What is the annual market size?`;
      solution = `${pop}m × ${share}% = ${fmt((pop * share) / 100, 2)}m buyers × ${perYear} purchases × £${price} = £${fmt(answer, 1)}m.`;
      meta = { kind, pop, share, perYear, price };
      skills.push("multiplication", "estimation");
      break;
    }
    case "margin": {
      const revenue = rng.int(4, 40 * L.scale) * 25;
      const marginPct = rng.pick([10, 12, 15, 20, 25, 30, 35, 40, 60]);
      const costs = revenue * (1 - marginPct / 100);
      answer = marginPct;
      show = (x) => `${fmt(x, 1)}%`;
      mistakes = [((revenue - costs) / costs) * 100, (costs / revenue) * 100, marginPct + 5, marginPct - 5, revenue - costs];
      prompt = `A business has revenue of £${fmtInt(revenue)}k and total costs of £${Number.isInteger(costs) ? fmtInt(costs) : fmt(costs, 2)}k. What is its profit margin?`;
      solution = `Profit = £${fmt(revenue - costs, 2)}k. Margin = profit ÷ revenue = ${marginPct}%. (Profit ÷ costs would be the mark-up.)`;
      meta = { kind, revenue, costs };
      skills.push("percentages");
      break;
    }
    case "payback": {
      const years = rng.pick([1.5, 2, 2.5, 3, 4, 5, 6, 8]);
      const saving = rng.int(2, 30) * 10;
      const invest = saving * years;
      answer = years;
      show = (x) => `${fmt(x, 2)} years`;
      mistakes = [saving / invest, years * 2, years + 1, years - 0.5, invest / (saving * 12)];
      prompt = `A machine costs £${fmtInt(invest)}k and saves £${saving}k a year. What is the payback period?`;
      solution = `£${fmtInt(invest)}k ÷ £${saving}k per year = ${fmt(years, 2)} years.`;
      meta = { kind, invest, saving };
      skills.push("division");
      break;
    }
  }

  const answerText = show(answer);
  const { options, correctIndex } = buildOptions(
    rng,
    answerText,
    mistakes.filter((x) => Number.isFinite(x) && x > 0).map(show),
    5,
    (k) => show(answer * (1 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1)),
  );
  return { prompt, display: { kind: "text" }, skills, answerText, answerValue: answer, options, correctIndex, solution, meta };
};
