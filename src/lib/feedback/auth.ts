import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

/**
 * The inbox is guarded by one password (FEEDBACK_ADMIN_PASSWORD). Signing in stores an
 * HMAC of it in an httpOnly cookie, so the password itself never sits in the browser,
 * and changing the password signs every browser out.
 */

export const INBOX_COOKIE = "fb_inbox";
const MAX_AGE = 60 * 60 * 24 * 30;

function password(): string | null {
  const p = process.env.FEEDBACK_ADMIN_PASSWORD;
  return p && p.length >= 8 ? p : null;
}

export function inboxPasswordSet(): boolean {
  return password() !== null;
}

function tokenFor(p: string): string {
  return createHmac("sha256", p).update("simplyfree-feedback-inbox").digest("hex");
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function isInboxAuthed(): Promise<boolean> {
  const p = password();
  if (!p) return false;
  const c = (await cookies()).get(INBOX_COOKIE)?.value;
  return !!c && same(c, tokenFor(p));
}

export async function signIn(attempt: string): Promise<boolean> {
  const p = password();
  if (!p || !same(tokenFor(attempt), tokenFor(p))) return false;
  (await cookies()).set(INBOX_COOKIE, tokenFor(p), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/feedback/inbox",
    maxAge: MAX_AGE,
  });
  return true;
}

export async function signOut(): Promise<void> {
  (await cookies()).delete({ name: INBOX_COOKIE, path: "/feedback/inbox" });
}
