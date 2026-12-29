import { useState } from "react"
import { Link, useParams } from "react-router-dom"
import { Flag } from "lucide-react"
import { toast } from "sonner"
import { formatDate, formatDateTime, formatKg, formatMoney, formatNumber, formatPrice } from "@/lib/format"
import { STATUS } from "@/lib/status"
import { dueText } from "@/lib/time"
import { ORDER_CODES, ORDER_NEXT, ORDER_STEPS, ordersOf, TODAY, type Order } from "@/sample/data"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { DutyTable, type Duty } from "@/components/farmora/business"
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table"
import { ProductCell } from "@/components/farmora/crop-art"
import { ConfirmDialog, ReasonDialog } from "@/components/farmora/dialogs"
import { DetailList, EmptyState, SectionCard } from "@/components/farmora/display"
import { FilterBar, nextDays, optionsOf, useFilters, type Filter } from "@/components/farmora/filter-bar"
import { ChatThread } from "@/components/farmora/messenger"
import { PageHeader } from "@/components/farmora/page-header"
import { History, Steps, type HistoryItem } from "@/components/farmora/progress-steps"
import { StatusBadge } from "@/components/farmora/status-badge"

const codeOf = (order: Order) => (order.disputed ? "DISPUTED" : ORDER_CODES[order.step])
const SIDE: Record<string, string> = { supplier: "Người bán", buyer: "Người mua" }
/** Ai đang giữ việc: chính mình, bên kia, hay điều phối viên. */
const holder = (order: Order, area: string) => (order.disputed ? "Điều phối viên xử lý sự cố" : order.step === 4 ? "Không còn việc" : `${ORDER_NEXT[order.step].who === area ? "Bạn" : SIDE[ORDER_NEXT[order.step].who]} ${ORDER_NEXT[order.step].task}`)

export const orderColumns = (area: string): Column<Order>[] => [
  { key: "code", header: "Đơn hàng", mobile: "title", sort: (row) => row.code, cell: (row) => <ProductCell name={row.product} sub={row.code} /> },
  { key: "partner", header: area === "supplier" ? "Người mua" : area === "buyer" ? "Người bán" : "Hai bên", cell: (row) => area === "supplier" ? row.buyer : area === "buyer" ? row.seller : <CellPair main={row.seller} sub={`bán cho ${row.buyer}`} /> },
  { key: "kg", header: "Khối lượng", unit: "kg", align: "right", sort: (row) => row.kg, cell: (row) => formatNumber(row.kg), total: (rows) => formatNumber(rows.reduce((sum, row) => sum + row.kg, 0)) },
  { key: "money", header: "Thành tiền", unit: "₫", align: "right", sort: (row) => row.kg * row.price, cell: (row) => formatNumber(row.kg * row.price), total: (rows) => formatNumber(rows.reduce((sum, row) => sum + row.kg * row.price, 0)) },
  { key: "status", header: "Trạng thái", mobile: "corner", cell: (row) => <StatusBadge group="order" code={codeOf(row)} /> },
  { key: "next", header: "Việc tiếp theo", cell: (row) => {
    const due = dueText(row.due, TODAY)
    return row.step === 4 ? holder(row, area) : <CellPair main={holder(row, area)} sub={`Hạn ${formatDate(row.due)}, ${due.text.toLowerCase()}`} tone={due.late ? "danger" : undefined} />
  } },
  { key: "go", header: "Thao tác", align: "right", mobile: "action", cell: (row) => <Button asChild size="sm" variant="outline"><Link to={`/mau/${area}/orders/${row.code}`} aria-label={`Mở đơn ${row.code}`}>Mở đơn</Link></Button> },
]

export function OrderList() {
  const { area = "supplier" } = useParams()
  const orders = ordersOf(area)
  const filters: Filter<Order>[] = [
    { key: "turn", label: "Tới lượt ai", group: "Tiến độ", options: [
      ...(area === "coordinator" ? [] : [{ value: "me", label: "Cần bạn xử lý", test: (row: Order) => holder(row, area).startsWith("Bạn") }]),
      { value: "them", label: area === "coordinator" ? "Đang thực hiện" : "Chờ bên kia", test: (row) => !row.disputed && row.step < 4 && !holder(row, area).startsWith("Bạn") },
      { value: "dispute", label: "Có sự cố", test: (row) => !!row.disputed },
      { value: "done", label: "Hoàn tất", test: (row) => row.step === 4 },
    ] },
    { key: "status", label: "Trạng thái", group: "Tiến độ", options: Object.entries(STATUS.order).filter(([code]) => orders.some((row) => codeOf(row) === code)).map(([code, item]) => ({ value: code, label: item.label, test: (row: Order) => codeOf(row) === code })) },
    { key: "due", label: "Hạn xử lý", group: "Tiến độ", date: (row) => (row.step < 4 ? [row.due, row.due] : undefined), options: [nextDays(TODAY, 0, "Hôm nay"), nextDays(TODAY, 3, "Trong 3 ngày tới")] },
    { key: "partner", label: area === "buyer" ? "Người bán" : "Người mua", group: "Giao dịch", options: optionsOf(orders, (row) => (area === "buyer" ? row.seller : row.buyer)) },
    { key: "product", label: "Nông sản", group: "Giao dịch", options: optionsOf(orders, (row) => row.product) },
  ]
  const { rows, bar } = useFilters(orders, (row) => `${row.code} ${row.product} ${row.buyer} ${row.seller}`, filters)
  return (
    <>
      <PageHeader title="Đơn hàng" accent="hàng" description="Mỗi đơn cho biết đang ở mốc nào, tới lượt ai và hạn ngày nào." />
      <FilterBar {...bar} placeholder="Mã đơn, nông sản hoặc đối tác" noun="đơn hàng" />
      {rows.length ? <DataTable caption="Đơn hàng" columns={orderColumns(area)} rows={rows} rowKey={(row) => row.code} /> : <EmptyState title="Không có đơn phù hợp" description="Thử từ khóa khác hoặc bỏ bớt bộ lọc." action={<Button variant="outline" onClick={bar.onClear}>Xóa lọc</Button>} />}
    </>
  )
}

const TIMES = ["14:05, 26/12/2026", "17:40, 27/12/2026", "09:10, 28/12/2026", "10:30, 28/12/2026", "15:00, 28/12/2026"]

/** Người mua, người bán và điều phối viên dùng chung trang này. */
export function OrderDetail() {
  const { area = "supplier", code } = useParams()
  const order = ordersOf(area).find((item) => item.code === code)
  if (!order) return <div className="pt-6"><EmptyState title="Không tìm thấy đơn hàng" description={`Bạn không có đơn nào mang mã ${code}.`} action={<Button asChild variant="outline"><Link to={`/mau/${area}/orders`}>Về danh sách đơn</Link></Button>} /></div>
  return <OrderView key={`${area}-${code}`} order={order} area={area} />
}

function OrderView({ order, area }: { order: Order; area: string }) {
  const [step, setStep] = useState(order.step)
  const [disputed, setDisputed] = useState(!!order.disputed)
  const [stamps, setStamps] = useState(TIMES.slice(0, order.step + 1))
  const [history, setHistory] = useState<HistoryItem[]>(() => [
    { at: "2026-12-26T14:05:00", who: "Hai bên", what: "đã chốt đơn" },
    { at: "2026-12-27T17:40:00", who: order.seller, what: "bắt đầu giao hàng", note: "Xe 66C-000.00" },
    { at: "2026-12-28T09:10:00", who: order.buyer, what: `xác nhận đã nhận ${formatKg(order.kg)}` },
    { at: "2026-12-28T10:30:00", who: order.buyer, what: `báo đã chuyển ${formatMoney(order.kg * order.price)}` },
    { at: "2026-12-28T15:00:00", who: order.seller, what: "xác nhận đã nhận tiền" },
  ].slice(0, order.step + 1).reverse())
  const total = formatMoney(order.kg * order.price)
  const next = ORDER_NEXT[step]
  const mine = next?.who === area
  const log = (what: string, note?: string) => setHistory((now) => [{ at: new Date().toISOString(), who: area === "supplier" ? order.seller : order.buyer, what, note }, ...now])
  const duty = (at: number, task: string, by: string, due: string, proof: string): Duty => ({ task, by, due, doneAt: stamps[at], proof: stamps[at] && proof, state: stamps[at] ? "done" : at === step + 1 ? "now" : "wait" })
  const duties = [
    duty(0, "Chốt điều kiện", "Hai bên", "26/12/2026", "Báo giá đã chọn"),
    duty(1, `Giao ${formatKg(order.kg)}`, order.seller, "28/12/2026", "Xe 66C-000.00"),
    duty(2, "Nhận và kiểm hàng", order.buyer, "28/12/2026", `Nhận đủ ${formatKg(order.kg)}`),
    duty(3, `Chuyển ${total}`, order.buyer, formatDate(order.due), "Người mua tự khai"),
    duty(4, "Xác nhận đã nhận tiền", order.seller, formatDate(order.due), "Người bán tự khai"),
  ]
  return (
    <>
      <PageHeader title={`Đơn hàng ${order.code}`} accent={order.code} badge={<StatusBadge group="order" code={disputed ? "DISPUTED" : ORDER_CODES[step]} />} description={`${formatKg(order.kg)} ${order.product}, ${order.seller} bán cho ${order.buyer}.`} crumbs={[{ label: "Đơn hàng", to: `/mau/${area}/orders` }]} />
      <div className="flex flex-col gap-4">
        <Card className="band ring-0">
          <CardContent className="flex flex-col gap-4">
            <Steps label="Tiến độ đơn hàng" current={step === 4 ? 5 : step} steps={ORDER_STEPS.map((label, index) => ({ label, note: stamps[index]?.slice(7) }))} />
            <div role="status" className="flex flex-col gap-3 border-t pt-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="text-2xl font-bold">{disputed ? "Đơn đang có sự cố" : !next ? "Đơn đã hoàn tất" : mine ? `Việc của bạn: ${next.task}` : `Đang chờ: ${SIDE[next.who].toLowerCase()} ${next.task}`}</h2>
                <p className="max-w-3xl text-muted-foreground">{disputed ? "Điều phối viên sẽ liên hệ hai bên. Đơn tạm dừng cho tới khi xử lý xong." : !next ? "Hai bên đã xong nghĩa vụ." : step >= 2 ? `Số tiền ${total}, hạn ${formatDate(order.due)}. Farmora không giữ tiền; hai bên chuyển khoản trực tiếp.` : "Hệ thống sẽ báo khi có thay đổi."}</p>
              </div>
              {!disputed && next && mine && (
                <div className="flex shrink-0 gap-2 max-sm:*:flex-1">
                  <ReasonDialog trigger={<Button variant="outline"><Flag /> Báo sự cố</Button>} title="Báo sự cố với đơn này?" description="Đơn sẽ tạm dừng để điều phối viên hỗ trợ." confirmLabel="Gửi báo cáo" danger reader="Bên kia và điều phối viên" onConfirm={(reason) => { log("báo sự cố", reason); setDisputed(true) }} />
                  <ConfirmDialog trigger={<Button>{next.action}</Button>} title={`${next.action}?`} description="Bên kia sẽ nhận thông báo ngay. Bạn không tự hoàn tác được bước này." confirmLabel={next.action} facts={[["Khối lượng", formatKg(order.kg)], ["Số tiền", total]]} onConfirm={() => { log(next.done); setStamps((now) => [...now, formatDateTime(new Date())]); setStep(step + 1); toast.success("Đã cập nhật đơn hàng") }} />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
        <SectionCard flush title="Nghĩa vụ hai bên" description="Mỗi nghĩa vụ ghi rõ ai làm, hạn nào và căn cứ xác nhận."><DutyTable duties={duties} /></SectionCard>
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <div className="flex flex-col gap-4 lg:col-span-2">
            <SectionCard title="Điều kiện đã chốt" description="Không đổi được sau khi chốt. Cần thay đổi thì hai bên báo điều phối viên.">
              <DetailList items={[["Nông sản", order.product], ["Phẩm cấp", "Loại 1"], ["Khối lượng", formatKg(order.kg)], ["Đơn giá", formatPrice(order.price)], ["Tổng tiền", total], ["Thanh toán", "Trong 2 ngày sau khi nhận"], ["Ngày giao", formatDate("2026-12-28")], ["Nơi nhận", "Quận 7, TP. Hồ Chí Minh"]]} />
            </SectionCard>
            <SectionCard flush title="Trao đổi" description="Tin nhắn được lưu cùng đơn và điều phối viên đọc được khi có sự cố.">
              <div className="border-t">
                <ChatThread id={order.code} placeholder={area === "coordinator" ? "Nhắn cho hai bên" : "Nhắn cho bên kia"} />
              </div>
            </SectionCard>
          </div>
          <SectionCard tone="soft" title="Lịch sử thao tác"><History items={history} /></SectionCard>
        </div>
      </div>
    </>
  )
}
