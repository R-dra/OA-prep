"use server";

import { insertFeedback } from "@/lib/feedback/store";
import { parseFeedback } from "@/lib/feedback/validate";

export type SubmitState = { status: "idle" } | { status: "sent" } | { status: "error"; error: string };

export async function submitFeedback(_prev: SubmitState, form: FormData): Promise<SubmitState> {
  const parsed = parseFeedback(form);
  // A bot that filled the honeypot gets a normal-looking success and nothing is stored.
  if (parsed.ok === "spam") return { status: "sent" };
  if (!parsed.ok) return { status: "error", error: parsed.error };
  const saved = await insertFeedback(parsed.value);
  if (!saved) return { status: "error", error: "Sorry, that didn't send. Please try again in a minute." };
  return { status: "sent" };
}
