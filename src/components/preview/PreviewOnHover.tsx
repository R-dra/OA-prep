"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";

// Loaded on first hover, so the catalogue doesn't ship every generator up front.
const DrillPreview = lazy(() => import("./DrillPreview"));
const OPEN_DELAY_MS = 350;

/**
 * Wraps a drill card. Resting a mouse on it opens a small looping demo above
 * the card. Touch and keyboard users get the card as normal; the demo is
 * decorative, so it is hidden from screen readers.
 */
export function PreviewOnHover({ slug, children }: { slug: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [below, setBelow] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const enter = (e: React.PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      // Open below the card when there isn't room above it.
      setBelow((box.current?.getBoundingClientRect().top ?? 400) < 340);
      setOpen(true);
    }, OPEN_DELAY_MS);
  };
  const leave = () => {
    window.clearTimeout(timer.current);
    setOpen(false);
  };

  return (
    <div ref={box} className="relative h-full" onPointerEnter={enter} onPointerLeave={leave}>
      {children}
      {open && (
        <div aria-hidden className={`pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 ${below ? "top-full mt-2" : "bottom-full mb-2"} preview-pop`}>
          <Suspense fallback={<div className="h-72 w-[23rem] rounded-xl border border-line bg-surface shadow-xl" />}>
            <DrillPreview slug={slug} />
          </Suspense>
        </div>
      )}
    </div>
  );
}
