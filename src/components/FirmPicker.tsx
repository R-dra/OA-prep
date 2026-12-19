"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { FIRMS, firmLogoUrl, type Firm } from "@/lib/firms";
import type { DrillSummary } from "@/lib/drills/summary";

function FirmLogo({ firm, size }: { firm: Firm; size: number }) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // An image can fail before React hydrates and attaches onError, so check once on mount.
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth === 0) setFailed(true);
  }, []);
  if (failed) {
    return (
      <span
        aria-hidden="true"
        style={{ width: size, height: size, fontSize: size * 0.55 }}
        className="inline-flex shrink-0 items-center justify-center rounded bg-surface-2 font-semibold text-muted"
      >
        {firm.name[0]}
      </span>
    );
  }
  return (
    // A tiny remote icon: next/image would add nothing here.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={img}
      src={firmLogoUrl(firm, size * 2)}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="shrink-0 rounded-sm bg-white"
    />
  );
}

export function FirmPicker({ drills }: { drills: DrillSummary[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const bySlug = new Map(drills.map((d) => [d.slug, d]));
  const firm = FIRMS.find((f) => f.slug === open);

  return (
    <section aria-labelledby="firm-picker-title" className="mt-4">
      <h2 id="firm-picker-title" className="text-sm text-muted">
        Practising for a firm? Pick one to see what to drill.
      </h2>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {FIRMS.map((f) => {
          const isOpen = f.slug === open;
          return (
            <button
              key={f.slug}
              type="button"
              aria-expanded={isOpen}
              aria-controls="firm-panel"
              onClick={() => setOpen(isOpen ? null : f.slug)}
              className={`flex items-center gap-1.5 rounded-md border px-2 py-1 text-sm ${
                isOpen ? "border-accent bg-accent-soft text-fg" : "border-line bg-surface text-muted hover:border-accent hover:text-fg"
              }`}
            >
              <FirmLogo firm={f} size={16} />
              {f.name}
            </button>
          );
        })}
      </div>

      {firm && (
        <div id="firm-panel" className="mt-3 rounded-lg border border-line bg-surface p-4">
          <div className="flex items-center gap-2">
            <FirmLogo firm={firm} size={24} />
            <h3 className="font-semibold">{firm.name}</h3>
            <button type="button" onClick={() => setOpen(null)} className="ml-auto text-sm text-muted hover:text-fg" aria-label={`Close ${firm.name}`}>
              Close
            </button>
          </div>
          {firm.note && <p className="mt-1 text-sm text-muted">{firm.note}</p>}
          <ol className="mt-3 grid gap-2 sm:grid-cols-2">
            {firm.drills.map((slug, i) => {
              const d = bySlug.get(slug);
              if (!d) return null;
              return (
                <li key={slug}>
                  <Link href={`/drills/${slug}`} className="flex gap-3 rounded-md border border-line p-2.5 hover:border-accent">
                    <span className="num mt-0.5 text-sm text-muted">{i + 1}</span>
                    <span>
                      <span className="block text-sm font-medium">{d.title}</span>
                      <span className="block text-xs text-muted">{d.summary}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 text-xs text-muted">From public reports. Firms change their tests every year.</p>
        </div>
      )}
    </section>
  );
}
