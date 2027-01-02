import { Check, Clock } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatDateTime, formatLeft } from "@/lib/format"
import { t } from "@/i18n"
import { useNow } from "@/components/orders/useNow"
import { ToneBadge } from "./status-badge"

export type Step = { label: string; note?: string }

/** The stages of a process: what is done, where it stands, what is left. */
export function Steps({ steps, current, label }: { steps: Step[]; current: number; label: string }) {
  return (
    <ol data-slot="steps" aria-label={label} className="flex flex-col md:flex-row">
      {steps.map((step, index) => {
        const done = index < current
        const active = index === current
        const last = index === steps.length - 1
        return (
          <li key={step.label} aria-current={active ? "step" : undefined} className={cn("relative flex gap-3 pb-5 last:pb-0 md:flex-1 md:flex-col md:gap-1.5 md:pb-0", last && "md:flex-none")}>
            {!last && <span aria-hidden className={cn("absolute top-7 bottom-0 left-3.5 -translate-x-1/2 border-l-2 md:hidden", done ? "border-primary" : "border-border")} />}
            {!last && <span aria-hidden className={cn("absolute top-3.5 right-0 left-7 -translate-y-1/2 border-t-2 max-md:hidden", done ? "border-primary" : "border-border")} />}
            <span
              className={cn(
                "relative z-10 grid size-7 shrink-0 place-items-center rounded-full font-heading text-sm",
                done && "bg-primary text-primary-foreground",
                active && "bg-mango text-mango-foreground",
                !done && !active && "border-2 border-input bg-card text-muted-foreground"
              )}
            >
              {done ? <Check className="size-4" aria-hidden /> : index + 1}
            </span>
            <span className="max-md:pt-0.5 md:pr-3">
              <span data-slot="step-label" className={cn("block", active ? "font-semibold" : !done && "text-muted-foreground")}>
                {step.label}
                {done && <span className="sr-only"> {t("controls.stepDone")}</span>}
              </span>
              {step.note && <span className="block text-sm text-muted-foreground">{step.note}</span>}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export type HistoryItem = { at: string; who: string; what: string; note?: string }

/** What happened, in the order given. */
export function History({ items }: { items: HistoryItem[] }) {
  return (
    <ol className="flex flex-col">
      {items.map((item, index) => (
        <li key={item.at + item.what} className="relative flex gap-3 pb-4 last:pb-0">
          {index < items.length - 1 && <span aria-hidden className="absolute top-3 bottom-0 left-1 w-px -translate-x-1/2 bg-border" />}
          <span aria-hidden className={cn("relative mt-1.5 size-2 shrink-0 rounded-full border-2 border-primary", index === items.length - 1 ? "bg-primary" : "bg-card")} />
          <div>
            <p>
              <span className="font-medium">{item.who}</span> {item.what}
            </p>
            {item.note && <p className="text-muted-foreground">{item.note}</p>}
            <time className="text-sm text-muted-foreground">{formatDateTime(item.at)}</time>
          </div>
        </li>
      ))}
    </ol>
  )
}

const DAY = 86_400_000
const two = (value: number) => String(value).padStart(2, "0")

/** Time left to a deadline; a warning colour under 3 hours. With "seconds", the last day ticks as HH:MM:SS. */
export function Countdown({ until, seconds = false }: { until: number; seconds?: boolean }) {
  const left = until - useNow(seconds ? 1000 : 30_000)
  const rest = Math.max(0, Math.floor(left / 1000))
  return (
    <ToneBadge tone={left <= 0 ? "danger" : left < 3 * 3_600_000 ? "warning" : "neutral"} icon={Clock} className="tabular">
      {seconds && left > 0 && left < DAY ? `${two(Math.floor(rest / 3600))}:${two(Math.floor(rest / 60) % 60)}:${two(rest % 60)}` : formatLeft(left)}
    </ToneBadge>
  )
}
