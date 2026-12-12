"use client";

import { useActionState, useState } from "react";
import { FEEDBACK_KINDS, KIND_LABELS, MESSAGE_MAX, type FeedbackKind } from "@/lib/feedback/validate";
import { submitFeedback, type SubmitState } from "./actions";

const INITIAL: SubmitState = { status: "idle" };

export function FeedbackForm() {
  const [state, action, pending] = useActionState(submitFeedback, INITIAL);
  const [kind, setKind] = useState<FeedbackKind>("idea");
  // Controlled fields, so React's post-submit form reset can't wipe a message that failed to send.
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [round, setRound] = useState(0);
  const [editedSinceError, setEditedSinceError] = useState(false);

  if (state.status === "sent" && round === 0) {
    return (
      <div role="status" className="rounded-lg border border-line bg-surface p-6">
        <p className="font-medium">Thanks, that&apos;s been sent.</p>
        <p className="mt-1 text-sm text-muted">Every message gets read.</p>
        <button
          type="button"
          onClick={() => {
            setMessage("");
            setRound(1);
          }}
          className="mt-4 text-sm font-medium text-accent hover:text-accent-strong"
        >
          Send another
        </button>
      </div>
    );
  }

  return (
    <form
      action={(fd) => {
        setRound(0);
        setEditedSinceError(false);
        action(fd);
      }}
      className="space-y-5 rounded-lg border border-line bg-surface p-5"
    >
      <fieldset>
        <legend className="text-sm font-medium">What&apos;s it about?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {FEEDBACK_KINDS.map((k) => (
            <label
              key={k}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent ${
                kind === k ? "border-accent bg-accent-soft text-fg" : "border-line text-muted hover:text-fg"
              }`}
            >
              <input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />
              {KIND_LABELS[k]}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="fb-message" className="text-sm font-medium">
          Your feedback
        </label>
        <textarea
          id="fb-message"
          name="message"
          required
          rows={6}
          maxLength={MESSAGE_MAX}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            setEditedSinceError(true);
          }}
          placeholder={kind === "content" ? "Which drill, and what looked wrong?" : "What would make the site better?"}
          className="mt-1 block w-full rounded-md border border-line bg-bg px-3 py-2 text-sm placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <p className="mt-1 text-right text-xs text-muted tabular-nums">
          {message.length}/{MESSAGE_MAX}
        </p>
      </div>

      <div>
        <label htmlFor="fb-email" className="text-sm font-medium">
          Email <span className="font-normal text-muted">(optional, only if you&apos;d like a reply)</span>
        </label>
        <input
          id="fb-email"
          name="email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setEditedSinceError(true);
          }}
          className="mt-1 block w-full rounded-md border border-line bg-bg px-3 py-2 text-sm focus:border-accent focus:outline-none"
        />
      </div>

      {/* Honeypot: hidden from people and screen readers, tempting to bots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>

      {state.status === "error" && !editedSinceError && (
        <p role="alert" className="text-sm text-bad">
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:bg-accent-strong disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send feedback"}
      </button>
    </form>
  );
}
