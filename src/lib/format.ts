/** Format a number for display: trims float noise, keeps up to `dp` decimals. */
export function fmt(x: number, dp = 4): string {
  if (!Number.isFinite(x)) return String(x);
  const r = Number(x.toFixed(dp));
  return Object.is(r, -0) ? "0" : String(r);
}

export function fmtSeconds(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

const SUFFIX: Record<string, number> = { k: 1e3, m: 1e6, mn: 1e6, b: 1e9, bn: 1e9, t: 1e12, tn: 1e12 };

/** Parse a typed numeric answer; accepts "1,234", " 12.5 ", "-3", "2.5k", "3m", "1.2bn", "4e6". */
export function parseTyped(input: string): number | null {
  const cleaned = input.replace(/[,\s£$]/g, "").toLowerCase();
  const m = /^(-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(k|mn|m|bn|b|tn|t)?$/.exec(cleaned);
  if (!m) return null;
  return Number(m[1]) * (m[2] ? SUFFIX[m[2]] : 1);
}

/** Compact large numbers: 12,300 → "12.3k", 4,500,000 → "4.5m". */
export function fmtCompact(x: number): string {
  const a = Math.abs(x);
  if (a >= 1e12) return `${fmt(x / 1e12, 2)}tn`;
  if (a >= 1e9) return `${fmt(x / 1e9, 2)}bn`;
  if (a >= 1e6) return `${fmt(x / 1e6, 2)}m`;
  if (a >= 1e4) return `${fmt(x / 1e3, 1)}k`;
  return fmt(x, 2);
}

/** Thousands separators, e.g. 1234567 → "1,234,567". */
export function fmtInt(x: number): string {
  return Math.round(x).toLocaleString("en-GB");
}

/** 1 → "1st", 22 → "22nd", 13 → "13th". */
export function ordinal(n: number): string {
  const v = n % 100;
  const suffix = v >= 11 && v <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}
