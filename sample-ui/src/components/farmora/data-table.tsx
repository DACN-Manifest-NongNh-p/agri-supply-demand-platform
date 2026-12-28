import { useState, type ReactNode } from "react"
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export type Column<Row> = {
  key: string
  header: string
  /** Đơn vị của cả cột, ghi ở tiêu đề để từng ô chỉ còn con số. */
  unit?: string
  cell: (row: Row) => ReactNode
  /** Số luôn căn phải. */
  align?: "right"
  sort?: (row: Row) => number | string
  /** Dòng tổng ở cuối bảng, tính trên các dòng đang hiện. */
  total?: (rows: Row[]) => ReactNode
  /** Vị trí trên điện thoại: tiêu đề thẻ, góc phải, dòng nút, hoặc dòng "nhãn: giá trị" (mặc định). */
  mobile?: "title" | "corner" | "action"
}

/** Bảng nghiệp vụ trên máy tính, tự chuyển thành thẻ trên điện thoại. Màn hình vừa thì bảng cuộn ngang, cột thao tác luôn ghim bên phải. */
export function DataTable<Row>({ caption, columns, rows, rowKey, bare, rowClass }: { caption: string; columns: Column<Row>[]; rows: Row[]; rowKey: (row: Row) => string; /** Bảng nằm sẵn trong một SectionCard. */ bare?: boolean; /** Nhấn một dòng, ví dụ dòng còn lệch điều kiện. */ rowClass?: (row: Row) => string | false }) {
  const [order, setOrder] = useState<{ key: string; down: boolean } | null>(null)
  const sortBy = columns.find((column) => column.key === order?.key)?.sort
  const sorted = sortBy
    ? [...rows].sort((a, b) => {
        const [x, y] = [sortBy(a), sortBy(b)]
        const result = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "vi")
        return order!.down ? -result : result
      })
    : rows
  const totals = columns.filter((column) => column.total)
  const slot = (row: Row, place: Column<Row>["mobile"]) => columns.filter((column) => column.mobile === place).map((column) => <div key={column.key}>{column.cell(row)}</div>)
  const table = (
    <Table>
      <caption className="sr-only">{caption}</caption>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          {columns.map((column) => {
            const active = order?.key === column.key
            const Icon = !active ? ChevronsUpDown : order.down ? ArrowDown : ArrowUp
            const unit = column.unit && <span className="font-normal">({column.unit})</span>
            return (
              <TableHead key={column.key} className={cn(column.align === "right" && "text-right", bare && "first:pl-4 last:pr-4")} aria-sort={active ? (order.down ? "descending" : "ascending") : undefined}>
                {column.sort ? (
                  <button type="button" className={cn("inline-flex items-center gap-1 rounded-md hover:text-foreground", active && "text-foreground")} onClick={() => setOrder({ key: column.key, down: active ? !order.down : false })}>
                    {column.header} {unit}
                    <Icon className="size-3.5" />
                  </button>
                ) : column.mobile === "action" ? (
                  <span className="sr-only">{column.header}</span>
                ) : (
                  <>{column.header} {unit}</>
                )}
              </TableHead>
            )
          })}
        </TableRow>
      </TableHeader>
      <TableBody>
        {sorted.map((row) => (
          <TableRow key={rowKey(row)} className={cn(rowClass?.(row))}>
            {columns.map((column) => (
              <TableCell key={column.key} className={cn(column.align === "right" && "text-right", bare && "first:pl-4 last:pr-4", column.mobile === "action" && "max-xl:sticky max-xl:right-0 max-xl:bg-card")}>{column.cell(row)}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
      {totals.length > 0 && (
        <TableFooter>
          <TableRow>
            {columns.map((column, index) => (
              <TableCell key={column.key} className={cn("font-semibold", column.align === "right" && "text-right", bare && "first:pl-4 last:pr-4")}>{index === 0 ? "Tổng cộng" : column.total?.(rows)}</TableCell>
            ))}
          </TableRow>
        </TableFooter>
      )}
    </Table>
  )
  const lines = (items: [Column<Row>, ReactNode][]) => (
    <dl className="grid gap-1.5">
      {items.map(([column, value]) => (
        <div key={column.key} className="flex justify-between gap-4">
          <dt className="text-muted-foreground">{column.header}{column.unit && ` (${column.unit})`}</dt>
          <dd className="tabular text-right">{value}</dd>
        </div>
      ))}
    </dl>
  )

  return (
    <>
      {bare ? <div className="max-md:hidden">{table}</div> : <Card className="py-0 max-md:hidden">{table}</Card>}
      <ul className={cn("flex flex-col md:hidden", bare ? "divide-y border-t" : "gap-3")} aria-label={caption}>
        {sorted.map((row) => (
          <li key={rowKey(row)} className={cn("flex flex-col gap-3 bg-card p-4", !bare && "rounded-xl shadow-sm ring-1 ring-border", rowClass?.(row))}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">{slot(row, "title")}</div>
              <div className="shrink-0">{slot(row, "corner")}</div>
            </div>
            {lines(columns.filter((column) => !column.mobile).map((column) => [column, column.cell(row)]))}
            <div className="empty:hidden [&_a]:w-full [&_button]:w-full">{slot(row, "action")}</div>
          </li>
        ))}
        {totals.length > 0 && (
          <li className={cn("bg-muted p-4 font-semibold", !bare && "rounded-xl")}>
            <p className="mb-2">Tổng cộng</p>
            {lines(totals.map((column) => [column, column.total!(rows)]))}
          </li>
        )}
      </ul>
    </>
  )
}

/** Ô hai dòng: ý chính ở trên, thông tin giúp nhận ra dòng đó ở dưới. */
export function CellPair({ main, sub, tone }: { main: ReactNode; sub: ReactNode; tone?: "warning" | "danger" | "success" }) {
  return (
    <>
      <span className="block font-medium">{main}</span>
      <span className={cn("block text-sm text-muted-foreground", tone === "warning" && "text-warning", tone === "danger" && "text-destructive", tone === "success" && "text-success")}>{sub}</span>
    </>
  )
}
