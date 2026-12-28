import { useSyncExternalStore } from "react"

type Theme = "light" | "dark"
const KEY = "farmora-sample-theme"
const listeners = new Set<() => void>()
let theme: Theme = localStorage.getItem(KEY) === "dark" ? "dark" : "light"

const apply = () => document.documentElement.classList.toggle("dark", theme === "dark")
apply()

/** Mặc định luôn là nền sáng; chỉ đổi khi người dùng chọn, không đi theo cài đặt của máy. */
export function setTheme(next: Theme) {
  theme = next
  localStorage.setItem(KEY, next)
  apply()
  listeners.forEach((notify) => notify())
}

export function useTheme() {
  const current = useSyncExternalStore(
    (notify) => {
      listeners.add(notify)
      return () => listeners.delete(notify)
    },
    () => theme
  )
  return { theme: current, setTheme }
}
