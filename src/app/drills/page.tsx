import type { Metadata } from "next";
import { DRILLS } from "@/lib/drills/registry";
import { toSummary } from "@/lib/drills/summary";
import { DrillCatalog } from "@/components/DrillCatalog";

export const metadata: Metadata = { title: "Drills" };

export default function DrillsPage() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Drills</h1>
      <p className="mt-1 text-muted">{DRILLS.length} timed drills. Each numeric question is generated fresh and checked by code.</p>
      <div className="mt-6">
        <DrillCatalog drills={DRILLS.map(toSummary)} />
      </div>
    </div>
  );
}
