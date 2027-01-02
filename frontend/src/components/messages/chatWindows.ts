// Which small chat windows are open in the bottom-right corner. The assistant is a window like any conversation, so
// both kinds sit side by side and share one limit; on a phone only the last one opened shows, over the whole screen.
import { useSyncExternalStore } from "react";
import { createStore } from "@/lib/store";

export const ASSISTANT = "assistant";

type State = {
  /** Conversation ids (and ASSISTANT), oldest first. */
  windows: { id: string; min: boolean }[];
  /** The window opened last, to put the cursor in its box. */
  focus: { id: string; at: number };
};

const store = createStore<State>(null, () => ({ windows: [], focus: { id: "", at: 0 } }));

const canMatch = typeof window !== "undefined" && typeof window.matchMedia === "function";
const matches = (query: string) => canMatch && window.matchMedia(query).matches;

export function useMedia(query: string) {
  return useSyncExternalStore(
    (notify) => {
      if (!canMatch) return () => undefined;
      const media = window.matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () => matches(query),
  );
}

const WIDE = "(min-width: 80rem)";
const MEDIUM = "(min-width: 60rem)";
const visible = (windows: State["windows"], limit: number) => windows.filter((item) => !item.min).slice(-limit).map((item) => item.id);

export function openWindow(id: string) {
  const limit = matches(WIDE) ? 3 : matches(MEDIUM) ? 2 : 1;
  store.set(({ windows, focus }) => ({
    windows: visible(windows, limit).includes(id) ? windows : [...windows.filter((item) => item.id !== id), { id, min: false }],
    focus: { id, at: focus.at + 1 },
  }));
}

export const minimizeWindow = (id: string) => store.set((now) => ({ ...now, windows: now.windows.map((item) => (item.id === id ? { ...item, min: true } : item)) }));
export const closeWindow = (id: string) => store.set((now) => ({ ...now, windows: now.windows.filter((item) => item.id !== id) }));
/** Leaving an area closes its conversations; the assistant stays. */
export const closeConversations = () => store.set((now) => ({ ...now, windows: now.windows.filter((item) => item.id === ASSISTANT) }));

export function useChatWindows() {
  const { windows, focus } = store.use();
  const wide = useMedia(WIDE);
  const medium = useMedia(MEDIUM);
  const phone = !useMedia("(min-width: 48rem)");
  const shown = visible(windows, wide ? 3 : medium ? 2 : 1);
  return {
    phone,
    focus,
    /** Ids of the windows on screen; the others wait as round buttons. */
    shown,
    waiting: windows.filter((item) => item.id !== ASSISTANT && !shown.includes(item.id)).map((item) => item.id),
  };
}
