import { Inbox, RefreshCw } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { formatKg } from "@/lib/format"
import { useUnits } from "@/lib/units"
import { TONE_CLASS, TONE_ICON, type Tone } from "@/lib/status"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Sprig } from "./crop-art"
import { Skeleton } from "@/components/ui/skeleton"

/**
 * Khối nội dung có tiêu đề. "flush": bảng bên trong rộng sát mép khối.
 * "tone" chọn nền theo vai trò: mặc định là khối đọc, soft là khối phụ đi kèm, leaf là khối cần làm ngay.
 */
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

/** Thông tin dạng "nhãn: giá trị". */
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

/** Thông báo nằm trong trang, ở lại cho tới khi vấn đề được xử lý. */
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

/** Không có dữ liệu: nói rõ vì sao trống và làm gì tiếp theo. */
export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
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
      title="Chưa tải được dữ liệu"
      description="Hãy kiểm tra kết nối mạng rồi thử lại. Thông tin bạn đã nhập vẫn còn."
      action={
        <Button variant="outline" onClick={onRetry}>
          <RefreshCw /> Thử lại
        </Button>
      }
    />
  )
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Đang tải" className="flex flex-col gap-3">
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

/** Khối lượng đã bán so với tổng. Ghi bằng kg; trên thẻ hàng dùng để so sánh thì theo đơn vị người xem chọn. */
export function QuantityMeter({ sold, total, compare }: { sold: number; total: number; compare?: boolean }) {
  const units = useUnits()
  const text = (kg: number) => (compare ? units.text("weight", kg) : formatKg(kg))
  const percent = Math.round((sold / total) * 100)
  return (
    <div className="flex flex-col gap-1.5">
      <div role="meter" aria-label="Đã bán" aria-valuemin={0} aria-valuemax={total} aria-valuenow={sold} aria-valuetext={`Đã bán ${text(sold)} trên ${text(total)}`} className="h-2.5 overflow-hidden rounded-full bg-rest">
        <div className="h-full rounded-full bg-bar" style={{ width: `${percent}%` }} />
      </div>
      <span className="tabular text-sm text-muted-foreground">
        Còn {text(total - sold)} trên {text(total)}
      </span>
    </div>
  )
}

/** So sánh vài con số bằng thanh ngang, một màu. */
export function BarList({ items, format }: { items: { label: string; value: number }[]; format: (value: number) => string }) {
  const max = Math.max(...items.map((item) => item.value), 1)
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.label}>
          <div className="mb-1 flex justify-between gap-4">
            <span>{item.label}</span>
            <span className="tabular font-medium">{format(item.value)}</span>
          </div>
          <div aria-hidden className="h-3 rounded-md bg-secondary">
            <div className="h-full rounded-md bg-bar" style={{ width: `${(item.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}
