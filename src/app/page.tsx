import Link from "next/link";
import { DRILLS } from "@/lib/drills/registry";
import { toSummary } from "@/lib/drills/summary";
import { DrillCard } from "@/components/DrillCard";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

const FEATURED = ["mental-maths", "numerical-reasoning", "probability", "make-a-market", "number-sequences", "case-maths"];

export default function Home() {
  const featured = FEATURED.map((s) => DRILLS.find((d) => d.slug === s)).filter((d) => d !== undefined);
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10">
      <section className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{SITE_NAME}</h1>
        <p className="mt-2 max-w-xl text-muted">
          {SITE_TAGLINE} Every numeric question is computed, not written, so you never run out and every answer is checked by code.
        </p>
        <Link href="/drills" className="mt-5 inline-block rounded-lg bg-accent px-5 py-2.5 font-medium text-on-accent hover:bg-accent-strong">
          Browse all {DRILLS.length} drills
        </Link>
      </section>

      <section aria-labelledby="featured-heading">
        <h2 id="featured-heading" className="mb-3 text-sm font-medium uppercase tracking-wide text-muted">
          Featured drills
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((d) => (
            <li key={d.slug}>
              <DrillCard drill={toSummary(d)} showCategory />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
