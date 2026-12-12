/** Pure validation for feedback submissions. Shared by the server action and tests. */

export const FEEDBACK_KINDS = ["idea", "bug", "content", "other"] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const KIND_LABELS: Record<FeedbackKind, string> = {
  idea: "Idea or request",
  bug: "Something's broken",
  content: "A question looks wrong",
  other: "Something else",
};

export const MESSAGE_MIN = 3;
export const MESSAGE_MAX = 2000;
export const EMAIL_MAX = 200;

export interface FeedbackInput {
  kind: FeedbackKind;
  message: string;
  email: string | null;
}

export type ParseResult = { ok: true; value: FeedbackInput } | { ok: false; error: string } | { ok: "spam" };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(v: FormDataEntryValue | null | undefined): string {
  return typeof v === "string" ? v.trim() : "";
}

/** Reads a submitted form. `website` is a honeypot: people never see it, so a filled one means a bot. */
export function parseFeedback(form: { get(name: string): FormDataEntryValue | null }): ParseResult {
  if (text(form.get("website")) !== "") return { ok: "spam" };

  const kindRaw = text(form.get("kind"));
  const kind = (FEEDBACK_KINDS as readonly string[]).includes(kindRaw) ? (kindRaw as FeedbackKind) : "other";

  const message = text(form.get("message")).replace(/\r\n/g, "\n");
  if (message.length < MESSAGE_MIN) return { ok: false, error: "Please write a little more." };
  if (message.length > MESSAGE_MAX) return { ok: false, error: `Please keep it under ${MESSAGE_MAX} characters.` };

  const emailRaw = text(form.get("email"));
  if (emailRaw && (emailRaw.length > EMAIL_MAX || !EMAIL_RE.test(emailRaw))) {
    return { ok: false, error: "That email address doesn't look right. You can leave it blank." };
  }

  return { ok: true, value: { kind, message, email: emailRaw || null } };
}
