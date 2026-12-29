import { useState, type ReactNode } from "react"
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { useUnits, type Kind, type Unit, type Units } from "@/lib/units"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"

type Tone = "warning" | "danger" | "success"

/** Cột khối lượng hoặc tiền. Bảng tự ghi đơn vị ở tiêu đề, quy đổi, căn phải, sắp xếp và cộng theo đơn vị gốc. */
export type MeasureOf<Row> = {
  kind: Kind
  /** Luôn là kg, ₫/kg hoặc ₫. */
  value: (row: Row) => number
  /** Đơn vị người đăng đã khai: khác đơn vị đang xem thì hiện thêm ở dòng dưới. */
  declared?: (row: Row) => Unit
  /** Dòng dưới của ô, thay cho cách ghi gốc. */
  note?: (row: Row, units: Units) => { text: string; tone?: Tone }
  sum?: boolean
  strong?: boolean
}

export type Column<Row> = {
  key: string
  header: string
  /** Số luôn căn phải. */
  align?: "right"
  sort?: (row: Row) => number | string
  /** Vị trí trên điện thoại: tiêu đề thẻ, góc phải, dòng nút, hoặc dòng "nhãn: giá trị" (mặc định). */
  mobile?: "title" | "corner" | "action"
} & ({ cell: (row: Row) => ReactNode; measure?: undefined } | { measure: MeasureOf<Row>; cell?: undefined })

/**
 * Bảng nghiệp vụ trên máy tính, tự chuyển thành danh sách trên điện thoại.
 * Màn hình vừa thì bảng cuộn ngang, cột thao tác luôn ghim bên phải. Nhiều hơn pageSize dòng thì chia trang.
 */
export function DataTable<Row>({ caption, columns, rows, rowKey, bare, rowClass, pageSize = 10 }: { caption: string; columns: Column<Row>[]; rows: Row[]; rowKey: (row: Row) => string; /** Bảng nằm sẵn trong một SectionCard. */ bare?: boolean; /** Nhấn một dòng, ví dụ dòng còn lệch điều kiện. */ rowClass?: (row: Row) => string | false; pageSize?: number }) {
  const units = useUnits()
  const [order, setOrder] = useState<{ key: string; down: boolean } | null>(null)
  const [wanted, setPage] = useState(0)

  const sorter = (column?: Column<Row>) => column?.sort ?? column?.measure?.value
  const sortBy = sorter(columns.find((column) => column.key === order?.key))
  const sorted = sortBy
    ? [...rows].sort((a, b) => {
        const [x, y] = [sortBy(a), sortBy(b)]
        const result = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "vi")
        return order!.down ? -result : result
      })
    : rows
  const pages = Math.ceil(rows.length / pageSize)
  const page = Math.min(wanted, Math.max(pages - 1, 0))
  const shown = sorted.slice(page * pageSize, (page + 1) * pageSize)

  const right = (column: Column<Row>) => column.align === "right" || !!column.measure
  const unitOf = (column: Column<Row>) => column.measure && units.unit[column.measure.kind]
  const draw = (column: Column<Row>, row: Row) => {
    const { measure } = column
    if (!measure) return column.cell(row)
    const value = measure.value(row)
    const main = <span className={cn("tabular", measure.strong && "font-semibold")}>{units.number(measure.kind, value)}</span>
    const note = measure.note?.(row, units)
    const sub = note?.text ?? units.original(measure.kind, value, measure.declared?.(row))
    return sub ? <CellPair plain main={main} sub={sub} tone={note?.tone} /> : main
  }
  const totals = columns.filter((column) => column.measure?.sum)
  const total = ({ measure }: Column<Row>) => measure?.sum && units.number(measure.kind, rows.reduce((sum, row) => sum + measure.value(row), 0))
  const slot = (row: Row, place: Column<Row>["mobile"]) => columns.filter((column) => column.mobile === place).map((column) => <div key={column.key}>{draw(column, row)}</div>)

  const lines = (items: [Column<Row>, ReactNode][]) => (
    <dl className="grid gap-1.5">
      {items.map(([column, value]) => (
        <div key={column.key} className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{column.header}{unitOf(column) && ` (${unitOf(column)})`}</dt>
          <dd className="tabular text-right">{value}</dd>
        </div>
      ))}
    </dl>
  )

  return (
    <div className={cn("overflow-hidden", bare ? "border-t" : "rounded-lg border bg-card")}>
      <div className="max-md:hidden">
        <Table>
          <caption className="sr-only">{caption}</caption>
          <TableHeader>
            <TableRow className="hover:[--row:var(--head)]">
              {columns.map((column) => {
                const active = order?.key === column.key
                const Icon = !active ? ChevronsUpDown : order.down ? ArrowDown : ArrowUp
                const label = <>{column.header}{unitOf(column) && <span className="font-normal"> ({unitOf(column)})</span>}</>
                return (
                  <TableHead key={column.key} className={cn(right(column) && "text-right", column.mobile === "action" && "sticky right-0 max-xl:border-l")} aria-sort={active ? (order.down ? "descending" : "ascending") : undefined}>
                    {sorter(column) ? (
                      <button type="button" className={cn("inline-flex items-center gap-1 rounded-sm hover:text-foreground", active && "text-foreground")} onClick={() => { setOrder({ key: column.key, down: active ? !order.down : false }); setPage(0) }}>
                        <span>{label}</span>
                        <Icon className={cn("size-3.5", active ? "text-primary" : "opacity-60")} />
                      </button>
                    ) : column.mobile === "action" ? (
                      <span className="sr-only">{column.header}</span>
                    ) : (
                      label
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((row) => (
              <TableRow key={rowKey(row)} className={cn(rowClass?.(row))}>
                {columns.map((column) => (
                  <TableCell key={column.key} className={cn(right(column) && "text-right", column.mobile === "action" && "sticky right-0 max-xl:border-l")}>{draw(column, row)}</TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
          {totals.length > 0 && (
            <TableFooter>
              <TableRow className="hover:[--row:var(--head)]">
                {columns.map((column, index) => (
                  <TableCell key={column.key} className={cn("tabular", right(column) && "text-right", column.mobile === "action" && "sticky right-0 max-xl:border-l")}>{index === 0 ? "Tổng cộng" : total(column)}</TableCell>
                ))}
              </TableRow>
            </TableFooter>
          )}
        </Table>
      </div>
      <ul className="flex flex-col divide-y md:hidden" aria-label={caption}>
        {shown.map((row) => (
          <li key={rowKey(row)} className={cn("flex flex-col gap-3 p-4", rowClass?.(row))}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">{slot(row, "title")}</div>
              <div className="shrink-0">{slot(row, "corner")}</div>
            </div>
            {lines(columns.filter((column) => !column.mobile).map((column) => [column, draw(column, row)]))}
            <div className="empty:hidden [&_a]:w-full [&_button]:w-full">{slot(row, "action")}</div>
          </li>
        ))}
        {totals.length > 0 && (
          <li className="bg-(--head) p-4 font-semibold">
            <p className="mb-2">Tổng cộng</p>
            {lines(totals.map((column) => [column, total(column)]))}
          </li>
        )}
      </ul>
      {pages > 1 && (
        <nav aria-label={`Trang của bảng ${caption}`} className="flex items-center justify-end gap-2 border-t px-4 py-2">
          <span aria-live="polite" className="tabular mr-auto text-sm text-muted-foreground">Dòng {page * pageSize + 1}–{page * pageSize + shown.length} trên {rows.length}</span>
          <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft /> Trước</Button>
          <Button variant="outline" size="sm" disabled={page === pages - 1} onClick={() => setPage(page + 1)}>Sau <ChevronRight /></Button>
        </nav>
      )}
    </div>
  )
}

/** Ô hai dòng: ý chính ở trên, thông tin giúp nhận ra dòng đó ở dưới. */
export function CellPair({ main, sub, tone, plain }: { main: ReactNode; sub: ReactNode; tone?: Tone; /** Ý chính là con số, không cần đậm hơn các cột khác. */ plain?: boolean }) {
  return (
    <>
      <span className={cn("block", !plain && "font-medium")}>{main}</span>
      <span className={cn("block text-sm text-muted-foreground", tone === "warning" && "text-warning", tone === "danger" && "text-destructive", tone === "success" && "text-success")}>{sub}</span>
    </>
  )
}
