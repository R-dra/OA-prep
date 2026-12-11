import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DRILLS, getDrill } from "@/lib/drills/registry";
import { ANSWER_LABEL, CATEGORY_LABEL, SCORING_LABEL } from "@/lib/drills/labels";
import { resolveDrill } from "@/lib/drills/types";
import { questionAt } from "@/lib/drills/run";
import { fmtSeconds } from "@/lib/format";
import { QuestionView } from "@/components/drill/QuestionView";

export function generateStaticParams() {
  return DRILLS.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: PageProps<"/drills/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const d = getDrill(slug);
  return { title: d?.title ?? "Drill", description: d?.summary };
}

const humanSkill = (s: string) => s.replace(/-/g, " ");

export default async function DrillPage({ params }: PageProps<"/drills/[slug]">) {
  const { slug } = await params;
  const config = getDrill(slug);
  if (!config) notFound();
  const formats = config.formats ?? [];
  // A fixed seed, so the sample is the same on every build and every visit.
  const sample = config.game ? null : questionAt(resolveDrill(config), `sample:${slug}`, 0);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <Link href="/drills" className="text-sm text-muted hover:text-fg">
        ← All drills
      </Link>
      <div className="mt-2 text-xs text-muted">{CATEGORY_LABEL[config.category]}</div>
      <h1 className="text-2xl font-semibold tracking-tight">{config.title}</h1>
      <p className="mt-1 text-muted">{config.summary}</p>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link href={`/drills/${slug}/play`} className="rounded-lg bg-accent px-5 py-2.5 font-medium text-on-accent hover:bg-accent-strong">
          Practice
        </Link>
        {config.ranked && (
          <Link href={`/drills/${slug}/play?mode=ranked`} className="rounded-lg border border-accent px-5 py-2.5 font-medium text-accent hover:bg-accent-soft">
            Ranked
          </Link>
        )}
      </div>

      <div className="mt-8 grid gap-8 sm:grid-cols-[1fr_16rem]">
        <div className="space-y-6">
          <section>
            <h2 className="text-sm font-medium">What it tests</h2>
            <p className="mt-1 text-sm text-muted">{config.about.tests}</p>
          </section>
          <section>
            <h2 className="text-sm font-medium">Where you&apos;ll meet it</h2>
            <p className="mt-1 text-sm text-muted">{config.about.whereYoullMeetIt}</p>
          </section>
          <section>
            <h2 className="text-sm font-medium">How to improve</h2>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted">
              {config.about.howToImprove.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        </div>
        <aside>
          <h2 className="text-sm font-medium">Skills</h2>
          <div className="mt-2 flex flex-wrap gap-1">
            {config.skills.map((s) => (
              <span key={s} className="rounded bg-surface-2 px-1.5 py-0.5 text-xs text-muted">
                {humanSkill(s)}
              </span>
            ))}
          </div>
        </aside>
      </div>

      {formats.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-medium">Formats</h2>
          <div className="mt-2 overflow-x-auto rounded-lg border border-line">
            <table className="w-full text-sm">
              <thead className="bg-surface-2 text-left text-xs text-muted">
                <tr>
                  <th scope="col" className="px-3 py-2 font-normal">
                    Format
                  </th>
                  <th scope="col" className="px-3 py-2 font-normal">
                    Questions
                  </th>
                  <th scope="col" className="px-3 py-2 font-normal">
                    Time
                  </th>
                  <th scope="col" className="px-3 py-2 font-normal">
                    Answer
                  </th>
                  <th scope="col" className="px-3 py-2 font-normal">
                    Scoring
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line bg-surface">
                {formats.map((f) => {
                  const r = resolveDrill(config, f.id);
                  return (
                    <tr key={f.id}>
                      <th scope="row" className="px-3 py-2 text-left font-medium">
                        <Link href={`/drills/${slug}/play?format=${f.id}`} className="hover:text-accent">
                          {f.label}
                        </Link>
                      </th>
                      <td className="num px-3 py-2">{typeof r.questionCount === "number" ? r.questionCount : "Until time's up"}</td>
                      <td className="num px-3 py-2">
                        {fmtSeconds(r.timing.seconds)}
                        {r.timing.mode === "per-question" ? " each" : ""}
                      </td>
                      <td className="px-3 py-2">{ANSWER_LABEL[r.answerType]}</td>
                      <td className="px-3 py-2 text-muted">{SCORING_LABEL[r.scoring]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {config.game && (
        <section className="mt-8">
          <h2 className="text-sm font-medium">Scoring</h2>
          <p className="mt-1 text-sm text-muted">{config.game.scoreNote}</p>
        </section>
      )}

      {sample && (
        <section className="mt-8">
          <h2 className="text-sm font-medium">Sample question</h2>
          <div className="mt-2 rounded-lg border border-line bg-surface p-4">
            <QuestionView question={sample} compact />
            {sample.options && (
              <ol className="mt-3 flex flex-wrap gap-2 text-sm">
                {sample.options.map((o, i) => (
                  <li key={o} className="num rounded border border-line px-2 py-1">
                    <span className="text-muted">{"ABCDE"[i]}</span> {o}
                  </li>
                ))}
              </ol>
            )}
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-accent">Show answer</summary>
              <p className="num mt-2">Answer: {sample.answerText}</p>
              <p className="mt-1 whitespace-pre-line text-muted">{sample.solution}</p>
            </details>
          </div>
        </section>
      )}
    </div>
  );
}
