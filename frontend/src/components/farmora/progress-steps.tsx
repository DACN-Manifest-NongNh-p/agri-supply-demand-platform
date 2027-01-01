import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { t } from "@/i18n"
import { formatDateTime } from "@/lib/format"

export type Step = { label: string; note?: string }

/** The stages of a process: what is done, where it stands, what is left. */
export function Steps({ steps, current, label }: { steps: Step[]; current: number; label: string }) {
  return (
    <ol aria-label={label} className="flex flex-col md:flex-row">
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
              <span className={cn("block", active ? "font-semibold" : !done && "text-muted-foreground")}>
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

/** What happened, newest first. */
export function History({ items }: { items: HistoryItem[] }) {
  return (
    <ol className="flex flex-col">
      {items.map((item, index) => (
        <li key={item.at + item.what} className="relative flex gap-3 pb-4 last:pb-0">
          {index < items.length - 1 && <span aria-hidden className="absolute top-3 bottom-0 left-1 w-px -translate-x-1/2 bg-border" />}
          <span aria-hidden className={cn("relative mt-1.5 size-2 shrink-0 rounded-full border-2 border-primary", index === 0 ? "bg-primary" : "bg-card")} />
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
