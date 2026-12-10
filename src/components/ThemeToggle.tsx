"use client";

import { useEffect, useSyncExternalStore } from "react";
import { applyTheme, THEME_KEY, type ThemeChoice } from "./theme";

const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
const read = (): ThemeChoice => (localStorage.getItem(THEME_KEY) as ThemeChoice | null) ?? "system";

const NEXT: Record<ThemeChoice, ThemeChoice> = { system: "light", light: "dark", dark: "system" };
const LABEL: Record<ThemeChoice, string> = { system: "Auto", light: "Light", dark: "Dark" };

export function ThemeToggle() {
  const choice = useSyncExternalStore(subscribe, read, () => "system" as ThemeChoice);

  // Keep following the OS while on "system".
  useEffect(() => {
    if (choice !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [choice]);

  return (
    <button
      type="button"
      onClick={() => {
        const next = NEXT[choice];
        localStorage.setItem(THEME_KEY, next);
        applyTheme(next);
        listeners.forEach((l) => l());
      }}
      className="rounded-md border border-line px-2.5 py-1 text-xs text-muted hover:text-fg"
      aria-label={`Theme: ${LABEL[choice]}. Click to change.`}
    >
      <span aria-hidden="true">{choice === "dark" ? "☾" : choice === "light" ? "☀" : "◐"}</span> {LABEL[choice]}
    </button>
  );
}
