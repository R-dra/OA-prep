"use client";

import { useState } from "react";
import { CATEGORY_LABEL, CATEGORY_ORDER } from "@/lib/drills/labels";
import { matchesQuery, type DrillSummary } from "@/lib/drills/summary";
import type { DrillCategory } from "@/lib/drills/types";
import { DrillCard } from "./DrillCard";
import { FirmPicker } from "./FirmPicker";

export function DrillCatalog({ drills }: { drills: DrillSummary[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<DrillCategory | "all">("all");
  const present = CATEGORY_ORDER.filter((c) => drills.some((d) => d.category === c));
  const shown = drills.filter((d) => (category === "all" || d.category === category) && matchesQuery(d, query));

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor="drill-search">
          Search drills
        </label>
        <input
          id="drill-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search drills, skills or formats (e.g. percentages, 80 in 8)"
          className="min-h-10 w-full rounded-md border border-line bg-surface px-3 outline-none focus:border-accent sm:max-w-sm"
        />
        <div role="radiogroup" aria-label="Category" className="flex flex-wrap gap-1.5">
          {(["all", ...present] as const).map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={category === c}
              onClick={() => setCategory(c)}
              className={`rounded-md border px-2.5 py-1 text-sm ${
                category === c ? "border-accent bg-accent-soft text-accent" : "border-line bg-surface text-muted hover:text-fg"
              }`}
            >
              {c === "all" ? "All" : CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
      </div>

      <FirmPicker drills={drills} />

      <p className="sr-only" aria-live="polite">
        {shown.length} drills shown
      </p>

      {shown.length === 0 && <p className="mt-8 text-muted">No drills match “{query}”.</p>}

      {present.map((c) => {
        const group = shown.filter((d) => d.category === c);
        if (group.length === 0) return null;
        return (
          <section key={c} aria-labelledby={`cat-${c}`} className="mt-8">
            <h2 id={`cat-${c}`} className="mb-3 text-sm font-medium uppercase tracking-wide text-muted">
              {CATEGORY_LABEL[c]} <span className="num font-normal">· {group.length}</span>
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {group.map((d) => (
                <li key={d.slug}>
                  <DrillCard drill={d} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
