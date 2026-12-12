"use client";

import { useActionState } from "react";
import { signInAction, type SignInState } from "./actions";

const INITIAL: SignInState = { error: null };

export function SignInForm() {
  const [state, action, pending] = useActionState(signInAction, INITIAL);
  return (
    <form action={action} className="mt-6 space-y-3 rounded-lg border border-line bg-surface p-5">
      <label htmlFor="inbox-password" className="text-sm font-medium">
        Password
      </label>
      <input
        id="inbox-password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
        className="block w-full rounded-md border border-line bg-bg px-3 py-2 text-sm focus:border-accent focus:outline-none"
      />
      {state.error && (
        <p role="alert" className="text-sm text-bad">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-on-accent hover:bg-accent-strong disabled:opacity-60"
      >
        {pending ? "Checking…" : "Open inbox"}
      </button>
    </form>
  );
}
