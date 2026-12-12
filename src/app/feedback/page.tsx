import type { Metadata } from "next";
import { FeedbackForm } from "./FeedbackForm";

export const metadata: Metadata = { title: "Feedback" };

export default function FeedbackPage() {
  return (
    <div className="mx-auto w-full max-w-xl px-4 py-8">
      <h1 className="text-2xl font-semibold tracking-tight">Feedback</h1>
      <p className="mt-1 text-muted">Found a bug, spotted a wrong answer, or want a new drill? Tell me here. It comes straight to me.</p>
      <div className="mt-6">
        <FeedbackForm />
      </div>
    </div>
  );
}
