import { describe, expect, it } from "vitest";
import { EMAIL_MAX, MESSAGE_MAX, parseFeedback } from "@/lib/feedback/validate";

function form(fields: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
}

describe("parseFeedback", () => {
  it("accepts a normal message and trims it", () => {
    const r = parseFeedback(form({ kind: "bug", message: "  The timer froze.  ", email: " me@example.com " }));
    expect(r).toEqual({ ok: true, value: { kind: "bug", message: "The timer froze.", email: "me@example.com" } });
  });

  it("treats a blank email as none and an unknown kind as other", () => {
    const r = parseFeedback(form({ kind: "<script>", message: "Nice site", email: "" }));
    expect(r).toEqual({ ok: true, value: { kind: "other", message: "Nice site", email: null } });
  });

  it("rejects messages that are too short or too long", () => {
    expect(parseFeedback(form({ message: "hi" })).ok).toBe(false);
    expect(parseFeedback(form({ message: "x".repeat(MESSAGE_MAX + 1) })).ok).toBe(false);
    expect(parseFeedback(form({ message: "x".repeat(MESSAGE_MAX) })).ok).toBe(true);
  });

  it("rejects malformed or overlong emails", () => {
    expect(parseFeedback(form({ message: "Hello there", email: "not-an-email" })).ok).toBe(false);
    expect(parseFeedback(form({ message: "Hello there", email: `${"a".repeat(EMAIL_MAX)}@x.io` })).ok).toBe(false);
  });

  it("flags a filled honeypot as spam before anything else", () => {
    expect(parseFeedback(form({ website: "http://spam", message: "" }))).toEqual({ ok: "spam" });
  });

  it("normalises Windows line endings", () => {
    const r = parseFeedback(form({ message: "line one\r\nline two" }));
    expect(r.ok === true && r.value.message).toBe("line one\nline two");
  });
});
