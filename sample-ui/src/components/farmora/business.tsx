import { ArrowRight, Check, ChevronRight, Minus, X } from "lucide-react"
import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { cn } from "@/lib/utils"
import { formatDate, formatDay, formatKg, formatMoney, formatNumber } from "@/lib/format"
import { addDays, dueText, daysBetween } from "@/lib/time"
import { Button } from "@/components/ui/button"
import { DataTable, type Column } from "./data-table"
import { ProductCell, Sprig } from "./crop-art"

export type Stage = { label: string; count: string; detail: string; todo?: string; to: string; /** Chức năng mở ra từ bước này. */ action: string }

/** Số lượng viết lớn, đơn vị viết nhỏ theo sau: "3 báo giá". */
function Count({ children, className }: { children: string; className?: string }) {
  const [, number, unit] = children.match(/^([\d.,]+)\s*(.*)$/) ?? [, children, ""]
  return <span className={cn("flex items-baseline gap-1.5", className)}><span className="font-heading text-3xl">{number}</span> <span className="font-semibold">{unit}</span></span>
}

/** Quy trình mua hoặc bán, mỗi bước một ô màu. Ô xanh nhạt là bước đang chờ người dùng, ô trắng là bước chỉ cần theo dõi. */
export function ProcessBar({ label, stages, queues }: { label: string; stages: Stage[]; /** Các hàng việc song song, không phải bước nối tiếp: bỏ số và đường nối. */ queues?: boolean }) {
  return (
    <ol aria-label={label} className="flex gap-2.5 max-lg:flex-col">
        {stages.map((stage, index) => (
          <li key={stage.label} className="flex-1">
            <Link to={stage.to} className={cn("group/stage relative flex h-full gap-3 overflow-hidden rounded-xl p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset lg:flex-col lg:gap-2", stage.todo ? "leaf" : "bg-card ring-1 ring-border")}>
              <Sprig className={cn("absolute -right-3 -bottom-4 size-20 max-lg:hidden", "text-primary/6")} />
              {!queues && <span aria-hidden className="relative grid size-7 shrink-0 place-items-center rounded-md bg-secondary font-heading text-primary lg:hidden">{index + 1}</span>}
              <span className="relative flex flex-1 flex-col max-lg:grid max-lg:grid-cols-[1fr_auto] max-lg:gap-x-3">
                <span className="flex items-center gap-2 text-sm font-semibold max-lg:col-start-1">{!queues && <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-md bg-secondary font-heading font-normal text-primary max-lg:hidden">{index + 1}</span>}{stage.label}</span>
                <Count className="max-lg:col-start-1 lg:mt-1">{stage.count}</Count>
                <span className="text-sm max-lg:col-start-1">{stage.detail}</span>
                {stage.todo && <span className="text-sm font-semibold max-lg:col-start-1">{stage.todo}</span>}
                <span className="mt-auto inline-flex items-center gap-1 pt-3 font-semibold text-primary max-lg:col-start-2 max-lg:row-span-3 max-lg:row-start-1 max-lg:my-auto max-lg:pt-0">{stage.action} <ArrowRight className="size-4 transition-transform group-hover/stage:translate-x-0.5" /></span>
              </span>
            </Link>
          </li>
        ))}
    </ol>
  )
}

export type Work = { id: string; task: string; reason: string; ref: string; partner: string; value?: number; due?: string; to: string; action: string }

/** Việc cần xử lý dạng vé, gấp nhất ở trên. Cuống vé ghi hạn; thân vé ghi làm gì, vì sao, với ai, bao nhiêu tiền. */
export function WorkList({ items, today }: { items: Work[]; today: string }) {
  return (
    <section>
      <div className="mb-2.5 flex flex-wrap items-baseline gap-x-3">
        <h2 className="text-2xl font-bold">Việc cần xử lý ({items.length})</h2>
        <p className="text-muted-foreground">Sắp theo hạn, việc gấp nhất ở trên.</p>
      </div>
      <ul className="flex flex-col gap-2.5">
        {items.map((item) => {
          const due = item.due ? dueText(item.due, today) : undefined
          return (
            <li key={item.id}>
              <div className="ticket soft flex rounded-xl">
                <div className={cn("flex w-(--stub) shrink-0 flex-col items-center justify-center rounded-l-xl px-2 py-3 text-center", !due ? "bg-accent" : due.late ? "bg-destructive-soft text-destructive" : due.text === "Hôm nay" ? "bg-mango text-mango-foreground" : "bg-lime text-lime-foreground")}>
                  <span className="text-sm">{due ? "Hạn" : "Không có"}</span>
                  <span className="font-heading text-2xl">{due ? formatDay(item.due!) : "hạn"}</span>
                  {due && <span className="text-sm">{due.text}</span>}
                </div>
                <div className="grid min-w-0 flex-1 items-center gap-x-5 gap-y-2.5 border-l-2 border-dashed border-background py-3 pr-4 pl-4 md:pl-5 lg:grid-cols-[1fr_7rem_12rem_8rem_8.5rem]">
                  <div><h3 className="font-semibold">{item.task}</h3><p className="text-sm text-muted-foreground">{item.reason}</p></div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-2 lg:contents">
                    {[["Mã", item.ref], ["Đối tác", item.partner], ["Giá trị", item.value ? formatMoney(item.value) : "Chưa có"]].map(([name, value]) => <div key={name}><dt className="text-sm text-muted-foreground">{name}</dt><dd className="tabular font-medium max-md:text-sm">{value}</dd></div>)}
                  </dl>
                  <Button asChild size="sm" variant={due?.text === "Hôm nay" ? "default" : "outline"}><Link to={item.to} aria-label={`${item.action}, ${item.ref}`}>{item.action}</Link></Button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export type Term = { label: string; need: string; have: string; ok: boolean; note?: string }

/** Đối chiếu từng điều kiện giữa hai bên. Nêu rõ lệch ở đâu, không chấm một con số phần trăm khó giải thích. */
export function TermsCompare({ needLabel, haveLabel, terms }: { needLabel: string; haveLabel: string; terms: Term[] }) {
  const columns: Column<Term>[] = [
    { key: "label", header: "Điều kiện", mobile: "title", cell: (term) => <span className="max-md:font-medium md:text-muted-foreground">{term.label}</span> },
    { key: "need", header: needLabel, cell: (term) => term.need },
    { key: "have", header: haveLabel, cell: (term) => <span className="font-medium">{term.have}</span> },
    { key: "result", header: "Kết quả", mobile: "corner", cell: (term) => (
      <span className={cn("flex items-center gap-1", term.ok ? "text-success" : "font-medium text-warning")}>{term.ok ? <Check className="size-4 shrink-0" /> : <X className="size-4 shrink-0" />}{term.ok ? "Đạt" : (term.note ?? "Không đạt")}</span>
    ) },
  ]
  return (
    <div className="max-md:overflow-hidden max-md:rounded-lg max-md:border [&>ul]:border-t-0">
      <DataTable bare caption="Đối chiếu điều kiện" columns={columns} rows={terms} rowKey={(term) => term.label} rowClass={(term) => !term.ok && "max-md:bg-warning-soft md:[--row:var(--warning-soft)] md:hover:[--row:var(--warning-soft)]"} />
    </div>
  )
}

export type Duty = { task: string; by: string; due: string; doneAt?: string; proof?: string; state: "done" | "now" | "wait" }

/** Nghĩa vụ của hai bên trong một đơn: việc nào, ai làm, hạn nào, làm lúc nào, căn cứ gì. */
export function DutyTable({ duties }: { duties: Duty[] }) {
  const columns: Column<Duty>[] = [
    { key: "task", header: "Nghĩa vụ", mobile: "title", cell: (duty) => <span className={cn("font-medium", duty.state === "wait" && "text-muted-foreground")}>{duty.task}</span> },
    { key: "by", header: "Bên thực hiện", cell: (duty) => duty.by },
    { key: "due", header: "Hạn", cell: (duty) => duty.due },
    { key: "done", header: "Thực hiện lúc", cell: (duty) => duty.doneAt ?? "Chưa" },
    { key: "proof", header: "Căn cứ", cell: (duty) => duty.proof ?? "Chưa có" },
    { key: "state", header: "Tình trạng", mobile: "corner", cell: (duty) => (
      <span className={cn("flex items-center gap-1 font-medium", duty.state === "done" ? "text-success" : duty.state === "now" ? "text-warning" : "text-muted-foreground")}>
        {duty.state === "done" ? <Check className="size-4" /> : duty.state === "now" ? <ChevronRight className="size-4" /> : <Minus className="size-4" />}
        {duty.state === "done" ? "Đã xong" : duty.state === "now" ? "Đang chờ" : "Chưa tới"}
      </span>
    ) },
  ]
  return <DataTable bare caption="Nghĩa vụ hai bên" columns={columns} rows={duties} rowKey={(duty) => duty.task} />
}

export type ScheduleRow = { id: string; name: string; from: string; to: string; total: number; sold: number; draft?: boolean; href: string }

/** Lịch giao hàng: mỗi hàng là một lô, chiều ngang là ngày. Phần đậm là khối lượng đã có đơn đặt. */
export function DeliverySchedule({ rows, today, days = 28, back = 3 }: { rows: ScheduleRow[]; today: string; days?: number; back?: number }) {
  const dates = Array.from({ length: days }, (_, index) => addDays(today, index - back))
  const place = (value: number) => (Math.min(days, Math.max(0, value)) / days) * 100
  const now = place(back + 0.5)
  return (
    <div>
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
        {[["bg-bar", "Đã có đơn đặt"], ["bg-rest", "Còn bán được"], ["border border-dashed border-input", "Bản nháp, chưa đăng"], ["w-0.5! bg-destructive", "Hôm nay"]].map(([className, label]) => <li key={label} className="flex items-center gap-1.5"><span aria-hidden className={cn("h-3 w-5 rounded-sm", className)} />{label}</li>)}
      </ul>
      <div className="overflow-hidden rounded-lg border">
        <div aria-hidden className="grid h-9 items-center bg-(--head) text-sm font-semibold text-(--head-foreground) md:grid-cols-[17rem_1fr]">
          <span className="px-3 max-md:hidden">Nguồn hàng</span>
          <span className="relative h-full">
            {dates.map((date, index) => (index - back) % 7 === 0 && index < days - 1 && <span key={index} className={cn("absolute inset-y-0 flex items-center whitespace-nowrap", index === back && "text-destructive")} style={{ left: `calc(${place(index + 0.5)}% + 4px)` }}>{formatDay(date)}</span>)}
          </span>
        </div>
        <ol className="divide-y">
          {rows.map((row) => {
            const from = place(daysBetween(today, row.from) + back)
            const to = place(daysBetween(today, row.to) + back + 1)
            const left = row.total - row.sold
            return (
              <li key={row.id} className="relative has-[a:hover]:bg-accent md:grid md:grid-cols-[17rem_1fr]">
                <div className="px-3 py-2">
                  <Link to={row.href} aria-label={`${row.name}, ${row.id}`} className="outline-none after:absolute after:inset-0 after:z-10 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset">
                    <ProductCell name={row.name} sub={row.draft ? `${row.id}, bản nháp` : left ? `Còn ${formatNumber(left)} / ${formatKg(row.total)}` : `${row.id}, hết hàng`} />
                  </Link>
                </div>
                <div className="relative h-8 md:h-auto md:border-l">
                  {dates.map((_, index) => (index - back) % 7 === 0 && index !== back && <span key={index} aria-hidden className="absolute inset-y-0 border-l border-border" style={{ left: `${place(index + 0.5)}%` }} />)}
                  <span aria-hidden className={cn("absolute top-1/2 h-5 -translate-y-1/2 overflow-hidden rounded-md", row.draft ? "border border-dashed border-input" : "bg-rest")} style={{ left: `${from}%`, width: `${to - from}%` }}>
                    <span className="block h-full bg-bar" style={{ width: `${(row.sold / row.total) * 100}%` }} />
                  </span>
                  <span aria-hidden className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-destructive" style={{ left: `${now}%` }} />
                  <span className="sr-only">Giao từ {formatDate(row.from)} đến {formatDate(row.to)}</span>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

/** Một phần trong ngăn bên phải hoặc trong thẻ: tiêu đề nhỏ rồi nội dung. */
export function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 font-semibold">{title}</h3>
      {children}
    </section>
  )
}
