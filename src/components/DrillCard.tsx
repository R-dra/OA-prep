import Link from "next/link";
import { CATEGORY_LABEL } from "@/lib/drills/labels";
import type { DrillSummary } from "@/lib/drills/summary";
import { PreviewOnHover } from "./preview/PreviewOnHover";

export function DrillCard({ drill, showCategory = false }: { drill: DrillSummary; showCategory?: boolean }) {
  return (
    <PreviewOnHover slug={drill.slug}>
      <Link href={`/drills/${drill.slug}`} className="block h-full rounded-lg border border-line bg-surface p-4 hover:border-accent">
        {showCategory && <div className="text-xs text-muted">{CATEGORY_LABEL[drill.category]}</div>}
        <div className="font-medium">{drill.title}</div>
        <p className="mt-1 text-sm text-muted">{drill.summary}</p>
        {drill.formats.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1">
            {drill.formats.slice(0, 4).map((f) => (
              <span key={f} className="rounded bg-surface-2 px-1.5 py-0.5 text-xs text-muted">
                {f}
              </span>
            ))}
          </div>
        )}
      </Link>
    </PreviewOnHover>
  );
}
