import { Inbox, RefreshCw } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { t } from "@/i18n"
import { TONE_CLASS, TONE_ICON, type Tone } from "@/lib/status"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Sprig } from "./crop-art"
import { Skeleton } from "@/components/ui/skeleton"

/** A block with a title. flush: a table inside reaches the edges. tone: soft for a side block, leaf for the one to act on now. */
const CARD_TONE = { soft: "soft ring-0", leaf: "leaf ring-0" }
export function SectionCard({ title, description, action, children, className, flush, tone }: { title: string; tone?: keyof typeof CARD_TONE; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <Card className={cn(flush && "gap-3 pb-0", tone && CARD_TONE[tone], className)}>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      {flush ? <div>{children}</div> : <CardContent>{children}</CardContent>}
    </Card>
  )
}

/** Facts as "label: value". */
export function DetailList({ items, columns = 2 }: { items: [string, ReactNode][]; columns?: 1 | 2 | 4 }) {
  return (
    <dl className={cn("grid gap-x-4 gap-y-3", columns === 1 && "gap-y-2", columns !== 1 && "grid-cols-2", columns === 4 && "lg:grid-cols-4")}>
      {items.map(([label, value]) => (
        <div key={label} className={columns === 1 ? "flex justify-between gap-4" : ""}>
          <dt className={cn("text-muted-foreground", columns !== 1 && "text-sm")}>{label}</dt>
          <dd className={cn("tabular font-medium", columns === 1 && "text-right")}>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** A message that stays on the page until the problem is solved. */
export function Notice({ tone = "info", title, children, action }: { tone?: Tone; title: string; children?: ReactNode; action?: ReactNode }) {
  const Icon = TONE_ICON[tone]
  return (
    <Alert role={tone === "danger" ? "alert" : "status"} className={cn("border-transparent", TONE_CLASS[tone], tone === "neutral" && "text-foreground")}>
      <Icon />
      <AlertTitle className="font-semibold">{title}</AlertTitle>
      {children && <AlertDescription className="col-start-2 text-foreground">{children}</AlertDescription>}
      {action && <div className="col-start-2 mt-2">{action}</div>}
    </Alert>
  )
}

/** Nothing to show: why, and what to do next. */
export function EmptyState({ title, description, action }: { title: string; description: ReactNode; action?: ReactNode }) {
  return (
    <Empty className="soft relative overflow-hidden py-10">
      <Sprig className="absolute -right-4 -bottom-6 size-44 text-primary/6" />
      <EmptyHeader>
        <EmptyMedia>
          <Inbox className="size-8 text-muted-foreground" />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  )
}

export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <EmptyState
      title={t("controls.loadFailed")}
      description={t("controls.loadFailedHint")}
      action={
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw /> {t("controls.tryAgain")}
        </Button>
      }
    />
  )
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label={t("common.loading")} className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 rounded-xl border bg-card p-4">
          <Skeleton className="size-10" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  )
}
