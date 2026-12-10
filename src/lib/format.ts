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

/** Parse a typed numeric answer; accepts "1,234", " 12.5 ", "-3". */
export function parseTyped(input: string): number | null {
  const cleaned = input.replace(/[,\s]/g, "");
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** 1 → "1st", 22 → "22nd", 13 → "13th". */
export function ordinal(n: number): string {
  const v = n % 100;
  const suffix = v >= 11 && v <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}
