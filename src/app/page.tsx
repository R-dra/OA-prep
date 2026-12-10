import Link from "next/link";
import { DRILLS } from "@/lib/drills/registry";
import { CATEGORY_LABEL } from "@/lib/drills/labels";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export default function Home() {
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10">
      <section className="mb-10">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{SITE_NAME}</h1>
        <p className="mt-2 max-w-xl text-muted">
          {SITE_TAGLINE} Every numeric question is computed, not written, so you never run out and every answer is checked by code.
        </p>
      </section>

      <section id="drills" aria-labelledby="drills-heading">
        <h2 id="drills-heading" className="mb-3 text-sm font-medium uppercase tracking-wide text-muted">
          Drills
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DRILLS.map((d) => (
            <li key={d.slug}>
              <Link
                href={`/drills/${d.slug}/play`}
                className="block h-full rounded-lg border border-line bg-surface p-4 hover:border-accent"
              >
                <div className="text-xs text-muted">{CATEGORY_LABEL[d.category]}</div>
                <div className="mt-1 font-medium">{d.title}</div>
                <p className="mt-1 text-sm text-muted">{d.summary}</p>
                {d.formats && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {d.formats.slice(0, 4).map((f) => (
                      <span key={f.id} className="rounded bg-surface-2 px-1.5 py-0.5 text-xs text-muted">
                        {f.label}
                      </span>
                    ))}
                  </div>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
