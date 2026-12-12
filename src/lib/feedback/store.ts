import "server-only";
import type { FeedbackInput, FeedbackKind } from "./validate";

/**
 * Feedback lives in a Supabase table, reached through its REST API with plain fetch
 * (no SDK). Only the server talks to it, with the secret key, so the table needs no
 * public RLS policies at all. See supabase/feedback.sql.
 */

export interface FeedbackRow {
  id: number;
  created_at: string;
  kind: FeedbackKind;
  message: string;
  email: string | null;
}

function config(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL?.replace(/\/+$/, "");
  const key = process.env.SUPABASE_SECRET_KEY;
  return url && key ? { url, key } : null;
}

export function feedbackConfigured(): boolean {
  return config() !== null;
}

function headers(key: string): Record<string, string> {
  const h: Record<string, string> = { apikey: key, "Content-Type": "application/json" };
  // Legacy service_role keys are JWTs and also go in Authorization; new sb_secret_ keys don't.
  if (key.startsWith("eyJ")) h.Authorization = `Bearer ${key}`;
  return h;
}

export async function insertFeedback(input: FeedbackInput): Promise<boolean> {
  const c = config();
  if (!c) return false;
  const res = await fetch(`${c.url}/rest/v1/feedback`, {
    method: "POST",
    headers: { ...headers(c.key), Prefer: "return=minimal" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  if (!res.ok) console.error("feedback insert failed", res.status, await res.text().catch(() => ""));
  return res.ok;
}

export async function listFeedback(limit = 200): Promise<FeedbackRow[] | null> {
  const c = config();
  if (!c) return null;
  const res = await fetch(`${c.url}/rest/v1/feedback?select=id,created_at,kind,message,email&order=created_at.desc&limit=${limit}`, {
    headers: headers(c.key),
    cache: "no-store",
  });
  if (!res.ok) {
    console.error("feedback list failed", res.status, await res.text().catch(() => ""));
    return null;
  }
  return (await res.json()) as FeedbackRow[];
}

export async function deleteFeedback(id: number): Promise<boolean> {
  const c = config();
  if (!c || !Number.isInteger(id)) return false;
  const res = await fetch(`${c.url}/rest/v1/feedback?id=eq.${id}`, { method: "DELETE", headers: headers(c.key), cache: "no-store" });
  return res.ok;
}
