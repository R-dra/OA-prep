import { createLocalStore, memoryKV } from "./local";
import type { ProgressStore } from "./types";

export * from "./types";

let store: ProgressStore | null = null;

/** The app-wide store. Uses localStorage in the browser, memory elsewhere. */
export function getStore(): ProgressStore {
  if (!store) {
    const kv = typeof window !== "undefined" && window.localStorage ? window.localStorage : memoryKV();
    store = createLocalStore(kv);
  }
  return store;
}
