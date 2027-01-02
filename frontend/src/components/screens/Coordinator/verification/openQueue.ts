// Every profile sent for review, shared by the menu, the home page, the queue and the "next profile" button.
import { useEffect } from "react";
import { createStore } from "@/lib/store";
import { coordinatorApi, toProblem, type Problem } from "@/lib/verification/api";
import type { ProfileItem } from "@/lib/verification/types";

type Queue = { items: ProfileItem[] | null; problem: Problem | null };
const store = createStore<Queue>(null, () => ({ items: null, problem: null }));
let loading: Promise<void> | null = null;
let timer: number | null = null;

/** After a failure the last list stays on screen. */
export function refreshQueue() {
  loading ??= coordinatorApi
    .profiles()
    .then(
      (items) => store.set({ items, problem: null }),
      (error) => store.set((current) => ({ ...current, problem: toProblem(error) })),
    )
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** Loads once and refreshes every minute while a coordinator page is open. */
export function useQueue() {
  const queue = store.use();
  useEffect(() => {
    void refreshQueue();
    timer ??= window.setInterval(() => void refreshQueue(), 60_000);
  }, []);
  return queue;
}
