import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DRILLS, getDrill } from "@/lib/drills/registry";
import { PlayClient } from "@/components/drill/PlayClient";

export function generateStaticParams() {
  return DRILLS.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: PageProps<"/drills/[slug]/play">): Promise<Metadata> {
  const { slug } = await params;
  return { title: getDrill(slug)?.title ?? "Drill" };
}

export default async function PlayPage({ params }: PageProps<"/drills/[slug]/play">) {
  const { slug } = await params;
  const drill = getDrill(slug);
  if (!drill) notFound();
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-4 py-10 text-muted">Loading {drill.title}…</div>}>
      <PlayClient slug={slug} />
    </Suspense>
  );
}
