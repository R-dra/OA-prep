"use client";

import { useEffect, useState } from "react";
import {
  bundleLabel,
  checkTrade,
  claims,
  encodeBoardResponse,
  isMinimalArbitrage,
  ITEMS,
  MAX_QTY,
  type BoardCard,
  type Trade,
} from "@/lib/drills/generators/orderbooks";

type Note = { tone: "good" | "bad" | "muted"; text: string } | null;

const netText = (net: number[]) =>
  net
    .map((n, i) => (n ? `${n > 0 ? "+" : "−"}${Math.abs(n)} ${ITEMS[i]}` : ""))
    .filter(Boolean)
    .join(", ");

/**
 * Interactive arbitrage board. Click Buy or Sell on a card to add that leg
 * (click again for 2× or 3×, once more to clear), then Submit. Valid finds are
 * kept; a submission that isn't an arbitrage counts as wrong.
 */
export function ArbBoard({
  cards,
  planted,
  onDraft,
  onDone,
}: {
  cards: BoardCard[];
  planted: number[];
  onDraft: (response: string) => void;
  onDone: (response: string) => void;
}) {
  const empty = () => new Array(cards.length).fill(0) as Trade;
  const [legs, setLegs] = useState<Trade>(empty);
  const [found, setFound] = useState<Trade[]>([]);
  const [wrong, setWrong] = useState(0);
  const [note, setNote] = useState<Note>(null);
  const any = legs.some((q) => q !== 0);
  const claimed = new Set(found.flatMap((t) => claims(planted, t)));

  // Keep the runner's copy current, so finds still count if the clock runs out.
  useEffect(() => {
    onDraft(encodeBoardResponse({ found, wrong }));
  }, [found, wrong, onDraft]);

  const bump = (i: number, side: 1 | -1) => {
    setNote(null);
    setLegs((ls) => {
      const next = [...ls];
      const q = ls[i] * side; // current quantity on this side
      next[i] = q > 0 ? (q < MAX_QTY ? (q + 1) * side : 0) : side;
      return next;
    });
  };

  const submit = () => {
    if (!any) return;
    const c = checkTrade(cards, legs);
    if (!c.flat) {
      setWrong((w) => w + 1);
      setNote({ tone: "bad", text: `Not an arbitrage: you'd be left with ${netText(c.net)}.` });
    } else if (c.profit <= 0) {
      setWrong((w) => w + 1);
      setNote({ tone: "bad", text: `Not an arbitrage: it's flat but ${c.profit === 0 ? "makes nothing" : `loses ${-c.profit}`}.` });
    } else if (!isMinimalArbitrage(cards, legs)) {
      setNote({ tone: "muted", text: "That contains a smaller arbitrage. Submit each one on its own." });
    } else if (claims(planted, legs).every((i) => claimed.has(i))) {
      setNote({ tone: "muted", text: "Already found: that mispriced quote has been used." });
    } else {
      setFound((f) => [...f, legs]);
      setNote({ tone: "good", text: `Arbitrage found: +${c.profit}.` });
    }
    setLegs(empty());
  };
  const reset = () => {
    setLegs(empty());
    setNote(null);
  };
  const done = () => onDone(encodeBoardResponse({ found, wrong }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      // Enter on a focused button already clicks it.
      if (e.target instanceof HTMLButtonElement && e.key === "Enter") return;
      const k = e.key.toLowerCase();
      if (k === "enter") submit();
      else if (k === "r") reset();
      else if (k === "n") done();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const legBtn = (i: number, side: 1 | -1) => {
    const q = legs[i] * side;
    const c = cards[i];
    const price = side === 1 ? c.buy : c.sell;
    const word = side === 1 ? "Buy" : "Sell";
    return (
      <button
        type="button"
        onClick={() => bump(i, side)}
        aria-pressed={q > 0}
        aria-label={`${word} ${bundleLabel(c.items)} at ${price}${q > 0 ? `, ${q} selected` : ""}`}
        className={`num min-h-11 min-w-20 rounded-md border px-2 py-1 text-sm ${
          q > 0 ? "border-accent bg-accent text-on-accent" : "border-transparent hover:border-line hover:bg-surface"
        }`}
      >
        {word} {price}
        {q > 0 && <span className="ml-1 text-xs opacity-90">×{q}</span>}
      </button>
    );
  };

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between text-sm text-muted">
        <span>Find every arbitrage: end up holding nothing, with money made.</span>
        <span className="num shrink-0" aria-live="polite">
          {claimed.size} found
        </span>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2" aria-label="Board">
        {cards.map((c, i) => (
          <li
            key={i}
            className={`flex items-center justify-between gap-2 rounded-xl border bg-surface-2 py-2 pr-2 pl-4 ${legs[i] ? "border-accent" : "border-transparent"}`}
          >
            <span className="font-medium">{bundleLabel(c.items)}</span>
            <span className="flex shrink-0 gap-1">
              {legBtn(i, 1)}
              {legBtn(i, -1)}
            </span>
          </li>
        ))}
      </ul>

      <p role="status" className={`mt-3 min-h-6 text-sm ${note?.tone === "good" ? "text-good" : note?.tone === "bad" ? "text-bad" : "text-muted"}`}>
        {note?.text}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={submit}
          disabled={!any}
          className="min-h-11 rounded-lg bg-accent px-5 font-medium text-on-accent hover:bg-accent-strong disabled:opacity-40"
        >
          Submit <kbd className="ml-1 text-xs opacity-80">Enter</kbd>
        </button>
        <button
          type="button"
          onClick={reset}
          disabled={!any}
          className="min-h-11 rounded-lg px-4 text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-40"
        >
          Reset <kbd className="ml-1 text-xs">R</kbd>
        </button>
        <button type="button" onClick={done} className="min-h-11 rounded-lg px-4 hover:bg-surface-2">
          {claimed.size ? "Next board" : "Skip board"} <kbd className="ml-1 text-xs text-muted">N</kbd>
        </button>
        {wrong > 0 && <span className="num ml-auto text-xs text-bad">{wrong} wrong</span>}
      </div>
    </div>
  );
}
