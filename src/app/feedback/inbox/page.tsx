import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { inboxPasswordSet, isInboxAuthed } from "@/lib/feedback/auth";
import { feedbackConfigured, listFeedback } from "@/lib/feedback/store";
import { KIND_LABELS } from "@/lib/feedback/validate";
import { deleteAction, signOutAction } from "./actions";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Feedback inbox", robots: { index: false, follow: false } };

const DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London" });

export default function InboxPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Feedback inbox</h1>
      <Suspense fallback={<p className="mt-4 text-muted">Loading…</p>}>
        <Inbox />
      </Suspense>
    </div>
  );
}

async function Inbox() {
  // Always render per request, even when the env vars are missing at build time.
  await connection();
  if (!inboxPasswordSet() || !feedbackConfigured()) {
    return (
      <p className="mt-4 text-muted">
        The inbox isn&apos;t set up yet. It needs SUPABASE_URL, SUPABASE_SECRET_KEY and FEEDBACK_ADMIN_PASSWORD (8+ characters) in the environment.
      </p>
    );
  }
  if (!(await isInboxAuthed())) return <SignInForm />;

  const rows = await listFeedback();
  return (
    <>
      <div className="mt-1 flex items-center gap-4 text-sm text-muted">
        <span>{rows === null ? "Couldn't load feedback." : `${rows.length} message${rows.length === 1 ? "" : "s"}, newest first`}</span>
        <form action={signOutAction} className="ml-auto">
          <button type="submit" className="hover:text-fg">
            Sign out
          </button>
        </form>
      </div>
      <ul className="mt-6 space-y-3">
        {rows?.map((r) => (
          <li key={r.id} className="rounded-lg border border-line bg-surface p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span className="rounded-full bg-accent-soft px-2 py-0.5 font-medium text-fg">{KIND_LABELS[r.kind] ?? r.kind}</span>
              <time dateTime={r.created_at}>{DATE.format(new Date(r.created_at))}</time>
              {r.email && (
                <a href={`mailto:${r.email}`} className="text-accent hover:text-accent-strong">
                  {r.email}
                </a>
              )}
              <form action={deleteAction} className="ml-auto">
                <input type="hidden" name="id" value={r.id} />
                <button type="submit" className="hover:text-bad">
                  Delete
                </button>
              </form>
            </div>
            <p className="mt-2 text-sm whitespace-pre-line">{r.message}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
