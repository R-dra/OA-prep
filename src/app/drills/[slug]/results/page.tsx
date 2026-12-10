import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DRILLS, getDrill } from "@/lib/drills/registry";
import { ResultsClient } from "@/components/drill/ResultsClient";

export function generateStaticParams() {
  return DRILLS.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: PageProps<"/drills/[slug]/results">): Promise<Metadata> {
  const { slug } = await params;
  return { title: `${getDrill(slug)?.title ?? "Drill"} results` };
}

export default async function ResultsPage({ params }: PageProps<"/drills/[slug]/results">) {
  const { slug } = await params;
  if (!getDrill(slug)) notFound();
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-4 py-10 text-muted">Loading results…</div>}>
      <ResultsClient slug={slug} />
    </Suspense>
  );
}
