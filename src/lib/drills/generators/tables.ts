import type { RNG } from "../../rng";
import type { DataTable } from "../types";

/** Invented data themes for Numerical Reasoning and Data Statements. */
export type TableTheme = {
  id: string;
  title: string;
  unit: string;
  /** Noun for one value, e.g. "revenue". */
  measure: string;
  rowHeader: string;
  rowPool: string[];
  cols: string[];
  /** A period just outside the table, for "cannot say" statements. */
  outsideCol: string;
  /** Things the table does not show, for "cannot say" statements. */
  missingFacts: string[];
  range: [number, number];
};

export const THEMES: TableTheme[] = [
  {
    id: "revenue",
    title: "Quarterly revenue by region",
    unit: "£m",
    measure: "revenue",
    rowHeader: "Region",
    rowPool: ["North", "South", "East", "West", "Central", "Coastal"],
    cols: ["Q1", "Q2", "Q3", "Q4"],
    outsideCol: "Q1 of next year",
    missingFacts: ["made a profit", "had more staff", "spent more on marketing"],
    range: [20, 160],
  },
  {
    id: "units",
    title: "Units sold by product line (thousands)",
    unit: "k units",
    measure: "unit sales",
    rowHeader: "Product",
    rowPool: ["Arden", "Brisk", "Calder", "Dune", "Ember", "Fenwick"],
    cols: ["2022", "2023", "2024", "2025"],
    outsideCol: "2021",
    missingFacts: ["had a higher price", "earned more revenue", "had more returns"],
    range: [10, 95],
  },
  {
    id: "visitors",
    title: "Website visitors by channel (thousands)",
    unit: "k visitors",
    measure: "visitors",
    rowHeader: "Channel",
    rowPool: ["Search", "Social", "Email", "Direct", "Referral"],
    cols: ["Jan", "Feb", "Mar", "Apr"],
    outsideCol: "May",
    missingFacts: ["had a higher conversion rate", "cost more per visitor", "brought in more sales"],
    range: [15, 120],
  },
  {
    id: "headcount",
    title: "Headcount by office",
    unit: "people",
    measure: "headcount",
    rowHeader: "Office",
    rowPool: ["Leeds", "Bristol", "Glasgow", "Cardiff", "Belfast", "Norwich"],
    cols: ["2022", "2023", "2024", "2025"],
    outsideCol: "2021",
    missingFacts: ["paid higher salaries", "had lower staff turnover", "had more office space"],
    range: [40, 400],
  },
];

export function buildTable(rng: RNG, rowCount = 4): { table: DataTable; theme: TableTheme } {
  const theme = rng.pick(THEMES);
  const rows = rng.shuffle(theme.rowPool).slice(0, rowCount);
  const [lo, hi] = theme.range;
  const values = rows.map(() => {
    // A drifting series looks like real data more than independent draws.
    let v = rng.int(lo, hi);
    return theme.cols.map((_, i) => {
      if (i > 0) v = Math.min(hi, Math.max(lo, Math.round(v * (1 + (rng.next() - 0.45) * 0.4))));
      return v;
    });
  });
  return {
    theme,
    table: { title: theme.title, unit: theme.unit, rowHeader: theme.rowHeader, rows, cols: theme.cols, values },
  };
}

export const rowTotal = (t: DataTable, r: number) => t.values[r].reduce((a, b) => a + b, 0);
export const colTotal = (t: DataTable, c: number) => t.values.reduce((a, row) => a + row[c], 0);
