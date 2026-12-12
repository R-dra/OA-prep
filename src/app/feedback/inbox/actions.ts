"use server";

import { redirect } from "next/navigation";
import { isInboxAuthed, signIn, signOut } from "@/lib/feedback/auth";
import { deleteFeedback } from "@/lib/feedback/store";

export type SignInState = { error: string | null };

export async function signInAction(_prev: SignInState, form: FormData): Promise<SignInState> {
  const attempt = form.get("password");
  if (typeof attempt !== "string" || !(await signIn(attempt))) {
    // Slow down guessing a little.
    await new Promise((r) => setTimeout(r, 800));
    return { error: "Wrong password." };
  }
  redirect("/feedback/inbox");
}

export async function signOutAction(): Promise<void> {
  await signOut();
  redirect("/feedback/inbox");
}

export async function deleteAction(form: FormData): Promise<void> {
  if (!(await isInboxAuthed())) return;
  await deleteFeedback(Number(form.get("id")));
  redirect("/feedback/inbox");
}
