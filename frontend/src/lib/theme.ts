// Light or dark. Light is the default: it changes only when the user chooses, not with the system setting.
// Only the admin area can be dark for now: the other pages still have colours made for a light background.
import { useEffect, useSyncExternalStore } from "react";

export type Theme = "light" | "dark";
const KEY = "admin-theme";
const listeners = new Set<() => void>();
let supported = 0;

function stored(): Theme {
  try {
    return localStorage.getItem(KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}
let theme = stored();
const current = (): Theme => (supported > 0 ? theme : "light");

function apply() {
  document.documentElement.classList.toggle("dark", current() === "dark");
  listeners.forEach((notify) => notify());
}

export function setTheme(next: Theme) {
  theme = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Not remembered.
  }
  apply();
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

export const useTheme = () => ({ theme: useSyncExternalStore(subscribe, current), setTheme });

/** Called by the layout of an area whose pages work on a dark background. */
export function useDarkSupport() {
  useEffect(() => {
    supported += 1;
    apply();
    return () => {
      supported -= 1;
      apply();
    };
  }, []);
}
