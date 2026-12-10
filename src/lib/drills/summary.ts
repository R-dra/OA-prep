import type { DrillCategory, DrillConfig, SkillTag } from "./types";

/** The serialisable part of a drill, safe to pass to client components. */
export type DrillSummary = {
  slug: string;
  title: string;
  summary: string;
  category: DrillCategory;
  skills: SkillTag[];
  formats: string[];
};

export const toSummary = (d: DrillConfig): DrillSummary => ({
  slug: d.slug,
  title: d.title,
  summary: d.summary,
  category: d.category,
  skills: d.skills,
  formats: (d.formats ?? []).map((f) => f.label),
});

export function matchesQuery(d: DrillSummary, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  const hay = [d.title, d.summary, ...d.skills, ...d.formats].join(" ").toLowerCase().replace(/-/g, " ");
  return needle.split(/\s+/).every((w) => hay.includes(w));
}
