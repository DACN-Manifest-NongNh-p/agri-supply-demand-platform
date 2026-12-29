import { useState } from "react"
import { Link } from "react-router-dom"
import { LayoutGrid, Plus, Table2 } from "lucide-react"
import { toast } from "sonner"
import transport from "@/assets/card-transport.jpg"
import { formatDate, formatDateTime, formatDay, formatKg, formatMoney, formatPrice } from "@/lib/format"
import { daysBetween, deliveryText } from "@/lib/time"
import { DEMANDS, LOTS, ON_SALE, ordersOf, PROPOSALS, TODAY, type Lot, type Proposal } from "@/sample/data"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ProcessBar, WorkList } from "@/components/farmora/business"
import { ProductCell } from "@/components/farmora/crop-art"
import { Hero } from "@/components/farmora/hero"
import { LotCard } from "@/components/farmora/lot-card"
import { PhotoGallery } from "@/components/farmora/photo-gallery"
import { PriceAxis } from "@/components/farmora/market-match"
import { Route } from "@/components/farmora/route"
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table"
import { UnitSwitch } from "@/components/farmora/unit-switch"
import { KG, packText, priceBoth, priceIn, toKg, unitOf, unitsFor, useUnits, weightBoth, weightIn, type Measure } from "@/lib/units"
import { ConfirmDialog, ReasonDialog } from "@/components/farmora/dialogs"
import { DetailList, EmptyState, QuantityMeter, SectionCard } from "@/components/farmora/display"
import { FilterBar, nextDays, optionsOf, useFilters, type Filter } from "@/components/farmora/filter-bar"
import { FormField, UnitInput } from "@/components/farmora/form"
import { PageHeader } from "@/components/farmora/page-header"
import { Countdown } from "@/components/farmora/progress-steps"
import { AFTER_ORDER, ProductDialog } from "@/components/farmora/product-dialog"
import { StatusBadge, StatusIcon } from "@/components/farmora/status-badge"
import { IdentityIcon, OriginIcon } from "@/components/farmora/trust-labels"
import { orderColumns } from "./orders"

const left = (lot: Lot) => lot.total - lot.sold
const DEMAND = DEMANDS[0]
const TODAY_END = Date.now() + 2.4 * 3_600_000

export function BuyerHome() {
  const orders = ordersOf("buyer")
  const at = (step: number) => orders.filter((order) => order.step === step && !order.disputed)
  const worth = (step: number) => formatMoney(at(step).reduce((sum, order) => sum + order.kg * order.price, 0))
  return (
    <>
      <Hero
        title="Chào chị Minh Anh, 3 nhà vườn vừa báo giá xoài"
        accent="3 nhà vườn vừa báo giá xoài"
        lead={`Báo giá thấp nhất ${formatPrice(35000)}. Chọn trước 17:00 hôm nay để kịp giao ngày 04/01.`}
        photo={transport}
        position="50% 45%"
        actions={<><Button asChild><Link to="/mau/buyer/demands">So sánh báo giá</Link></Button><Button asChild variant="outline"><Link to="/mau/buyer/demands/new"><Plus /> Tạo yêu cầu mua</Link></Button></>}
      >
        <ProcessBar
          label="Quy trình mua hàng"
          stages={[
            { label: "Yêu cầu đang mở", count: "1 yêu cầu", detail: `Cần ${formatKg(DEMAND.kg)}`, to: "/mau/buyer/demands", action: "Xem yêu cầu" },
            { label: "Chờ bạn chọn", count: `${PROPOSALS.length} báo giá`, detail: `Từ ${formatPrice(35000)}`, todo: "Đóng lúc 17:00 hôm nay", to: "/mau/buyer/demands", action: "So sánh" },
            { label: "Đang giao tới", count: `${at(1).length} đơn`, detail: worth(1), to: "/mau/buyer/orders", action: "Theo dõi đơn" },
            { label: "Chờ bạn chuyển tiền", count: `${at(2).length} đơn`, detail: worth(2), todo: `Hạn ${formatDate("2026-12-30")}`, to: "/mau/buyer/orders/DH-1042", action: "Chuyển tiền" },
            { label: "Hoàn tất trong tháng", count: `${at(4).length} đơn`, detail: worth(4), to: "/mau/buyer/orders", action: "Xem lịch sử" },
          ]}
        />
      </Hero>
      <div className="flex flex-col gap-6">
        <WorkList
          today={TODAY}
          items={[
            { id: "1", task: "Chọn người bán", reason: "3 báo giá cho 2.000 kg Xoài Cát Hòa Lộc", ref: DEMAND.code, partner: "3 người bán", value: 73000000, due: TODAY, to: "/mau/buyer/demands", action: "So sánh báo giá" },
            { id: "2", task: "Nhận và kiểm hàng", reason: "600 kg Bưởi da xanh đang trên đường tới", ref: "DH-1040", partner: "HTX Bưởi Mỹ Thạnh", value: 25200000, due: "2026-12-29", to: "/mau/buyer/orders/DH-1040", action: "Xem đơn" },
            { id: "3", task: "Chuyển tiền", reason: "Đã nhận đủ 1.000 kg Xoài Cát Hòa Lộc", ref: "DH-1042", partner: "HTX Xoài Thuận Nam", value: 37000000, due: "2026-12-30", to: "/mau/buyer/orders/DH-1042", action: "Mở đơn" },
          ]}
        />
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <SectionCard className="lg:col-span-2" title={`Báo giá cho ${formatKg(DEMAND.kg)} ${DEMAND.product}`} description={`${DEMAND.code}, cần giao trước ${formatDate(DEMAND.by)} tại ${DEMAND.place}.`} action={<Countdown until={TODAY_END} />}>
            <PriceAxis offers={PROPOSALS} max={DEMAND.max} />
            <ul className="mt-3 divide-y border-y">
              {PROPOSALS.map((row) => (
                <li key={row.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2">
                  <span className="min-w-44 font-medium">{row.seller}</span>
                  <span className={row.kg < DEMAND.kg ? "text-warning" : "text-muted-foreground"}>{row.kg < DEMAND.kg ? `Thiếu ${formatKg(DEMAND.kg - row.kg)}` : "Đủ khối lượng"}</span>
                  <span className="text-muted-foreground">Giao {formatDay(row.date)}</span>
                  <OriginIcon origin={row.origin} />
                  <span className="tabular min-w-24 text-right font-semibold">{formatMoney(row.price * row.kg)}</span>
                </li>
              ))}
            </ul>
            <Button asChild className="mt-4"><Link to="/mau/buyer/demands">So sánh và chọn</Link></Button>
          </SectionCard>
          <SectionCard tone="soft" title="Chuyến hàng đang tới" description="DH-1040, 600 kg Bưởi da xanh">
            <Route from="Bến Tre" to="Quận 7" percent={64} />
            <div className="mt-3"><DetailList columns={1} items={[["Dự kiến tới", "09:00, 29/12"], ["Người bán", "HTX Bưởi Mỹ Thạnh"], ["Phải trả", formatMoney(25200000)]]} /></div>
            <Button asChild variant="outline" size="sm" className="mt-3"><Link to="/mau/buyer/orders/DH-1040">Mở đơn</Link></Button>
          </SectionCard>
        </div>
        <section>
          <div className="mb-2.5 flex items-center justify-between gap-4"><h2 className="text-2xl font-bold">Đang vào mùa</h2><Button asChild variant="outline" size="sm"><Link to="/mau/buyer/market">Xem cả chợ ({ON_SALE.length})</Link></Button></div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{ON_SALE.slice(1, 4).map((lot) => <MarketCard key={lot.code} lot={lot} />)}</div>
        </section>
        <SectionCard flush title="Đơn hàng đang thực hiện" description="Hàng sẽ về và tiền phải trả trong những ngày tới." action={<Button asChild variant="outline" size="sm"><Link to="/mau/buyer/orders">Tất cả đơn hàng</Link></Button>}>
          <DataTable bare caption="Đơn hàng đang thực hiện" columns={orderColumns("buyer")} rows={orders.filter((order) => order.step < 4)} rowKey={(order) => order.code} />
        </SectionCard>
      </div>
    </>
  )
}

const MarketCard = ({ lot }: { lot: Lot }) => <LotCard lot={lot} today={TODAY} actions={<><LotDialog lot={lot} /><Button asChild size="sm"><Link to="/mau/buyer/market/lot" aria-label={`Đặt mua ${lot.code}`}>Đặt mua</Link></Button></>} />

const MARKET_FILTERS: Filter<Lot>[] = [
  { key: "product", label: "Nông sản", group: "Hàng hóa", options: optionsOf(ON_SALE, (lot) => lot.product) },
  { key: "province", label: "Tỉnh", group: "Giao hàng", options: optionsOf(ON_SALE, (lot) => lot.province) },
  { key: "grade", label: "Phẩm cấp", group: "Hàng hóa", options: optionsOf(ON_SALE, (lot) => lot.grade) },
  { key: "when", label: "Thời gian giao", group: "Giao hàng", date: (lot) => [lot.from, lot.to], options: [nextDays(TODAY, 0, "Giao được ngay"), nextDays(TODAY, 7, "Trong 7 ngày tới")] },
  { key: "origin", label: "Nguồn gốc", group: "Hàng hóa", options: [{ value: "yes", label: "Đã đối chiếu", test: (lot) => lot.origin }, { value: "no", label: "Chưa đối chiếu", test: (lot) => !lot.origin }] },
]

const MARKET_COLUMNS: Column<Lot>[] = [
  { key: "name", header: "Nông sản", mobile: "title", sort: (lot) => lot.product, cell: (lot) => <ProductCell name={lot.product} sub={`${lot.code}, ${lot.grade}`} /> },
  { key: "seller", header: "Người bán", sort: (lot) => lot.seller, cell: (lot) => <CellPair main={lot.seller} sub={lot.province} /> },
  { key: "price", header: "Đơn giá", measure: { kind: "price", value: (lot) => lot.price, declared: unitOf, strong: true } },
  { key: "left", header: "Còn bán", measure: { kind: "weight", value: left } },
  { key: "min", header: "Đặt tối thiểu", measure: { kind: "weight", value: (lot) => lot.min, declared: unitOf } },
  { key: "date", header: "Thời gian giao", sort: (lot) => lot.from, cell: (lot) => <CellPair main={`${formatDay(lot.from)} – ${formatDay(lot.to)}`} sub={deliveryText(lot.from, lot.to, TODAY).text} /> },
  { key: "origin", header: "Nguồn gốc", cell: (lot) => <OriginIcon origin={lot.origin} /> },
  { key: "go", header: "Thao tác", align: "right", mobile: "action", cell: (lot) => <LotDialog lot={lot} /> },
]

function LotDialog({ lot }: { lot: Lot }) {
  const [open, setOpen] = useState(false)
  return <ProductDialog lot={lot} today={TODAY} open={open} onOpenChange={setOpen} trigger={<Button size="sm" variant="outline" aria-label={`Xem ${lot.code}`}>Xem hàng</Button>} order={<OrderPanel lot={lot} onSent={() => setOpen(false)} />} />
}

/** Giá, khối lượng còn lại và phần đặt mua. */
function OrderPanel({ lot, onSent }: { lot: Lot; onSent?: () => void }) {
  const declared = unitOf(lot)
  const units = unitsFor(lot.pack)
  const view = useUnits()
  const [want, setWant] = useState<Measure>({ amount: Math.min(500, left(lot)), unit: "kg" })
  const unit = units.find((item) => item.code === want.unit)!
  const kg = toKg(want, units)
  const pack = declared.code === "pack" ? declared : undefined
  const error = !kg
    ? "Nhập khối lượng muốn mua."
    : kg > left(lot) ? `Chỉ còn ${weightBoth(left(lot), unit)}.`
    : kg < lot.min ? `Đặt tối thiểu ${weightBoth(lot.min, unit)}.`
    : pack && Math.abs(kg / pack.kg - Math.round(kg / pack.kg)) > 1e-6 ? `Hàng bán nguyên ${pack.label}, hãy đặt theo bội số ${formatKg(pack.kg)}.`
    : undefined
  const total = formatMoney(Math.round((kg ?? 0) * lot.price))
  const other = pack && unit.code !== "pack" ? pack : unit.code === "kg" ? undefined : KG
  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="font-heading text-3xl">{formatPrice(lot.price)}</p>
        {declared !== KG && <p className="text-muted-foreground">{priceIn(lot.price, declared)}{pack && ` ${formatKg(pack.kg)}`}</p>}
        {view.currency.code !== "VND" && <p className="text-sm text-muted-foreground">Tham khảo: {view.text("price", lot.price)}</p>}
      </div>
      <QuantityMeter sold={lot.sold} total={lot.total} />
      <FormField label="Khối lượng muốn mua" hint={`Từ ${weightIn(lot.min, unit)} đến ${weightIn(left(lot), unit)}.`} error={error}>{(control) => <UnitInput {...control} kind="weight" units={units} value={want} onChange={setWant} />}</FormField>
      <DetailList columns={1} items={[...(other ? [["Tương đương", weightIn(kg ?? 0, other)] as [string, string]] : []), ["Tạm tính", total]]} />
      <ConfirmDialog
        trigger={<Button disabled={!!error}>Đặt mua</Button>}
        title="Gửi đơn đặt mua?"
        description="Người bán cần xác nhận thì đơn mới được chốt."
        confirmLabel="Gửi đơn"
        facts={[["Hàng", lot.product], ["Khối lượng", weightBoth(kg ?? 0, declared)], ["Đơn giá", formatPrice(lot.price)], ["Tổng tiền", total]]}
        onConfirm={() => {
          toast.success("Đã gửi đơn đặt mua", { description: "Người bán sẽ trả lời trong 24 giờ." })
          onSent?.()
        }}
      />
    </div>
  )
}

const lotTerms = (lot: Lot): [string, string][] => [["Đơn giá", priceBoth(lot.price, unitOf(lot))], ["Phẩm cấp", lot.grade], ["Giao trong khoảng", `${formatDate(lot.from)} – ${formatDate(lot.to)}`], ["Nơi giao", lot.province], ["Đặt tối thiểu", weightBoth(lot.min, unitOf(lot))], ["Đóng gói", packText(lot.pack)]]

export function Market() {
  const { rows, bar } = useFilters(ON_SALE, (lot) => `${lot.product} ${lot.seller} ${lot.code}`, MARKET_FILTERS)
  return (
    <>
      <PageHeader title="Chợ nông sản" accent="nông sản" description="Hàng đang bán từ người bán đã xác minh danh tính. Đặt trực tiếp theo giá niêm yết." actions={<Button asChild variant="outline"><Link to="/mau/buyer/demands/new">Không thấy hàng? Tạo yêu cầu mua</Link></Button>} />
      <FilterBar {...bar} placeholder="Nông sản, người bán hoặc mã" noun="nguồn hàng" tools={<UnitSwitch />} />
      {rows.length ? (
        <Tabs defaultValue="cards">
          <TabsList>
            <TabsTrigger value="cards"><LayoutGrid /> Thẻ hàng</TabsTrigger>
            <TabsTrigger value="table"><Table2 /> Bảng so sánh</TabsTrigger>
          </TabsList>
          <TabsContent value="cards"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{rows.map((lot) => <MarketCard key={lot.code} lot={lot} />)}</div></TabsContent>
          <TabsContent value="table"><DataTable caption="Hàng đang bán" columns={MARKET_COLUMNS} rows={rows} rowKey={(lot) => lot.code} /></TabsContent>
        </Tabs>
      ) : <EmptyState title="Chưa có hàng phù hợp" description="Bỏ bớt bộ lọc, hoặc tạo yêu cầu mua để người bán tự báo giá cho bạn." action={<Button variant="outline" onClick={bar.onClear}>Xóa lọc</Button>} />}
    </>
  )
}

export function LotDetail() {
  const lot = LOTS[0]
  return (
    <>
      <PageHeader title={lot.product} accent={lot.product.replace(/^\S+ /, "")} badge={<StatusIcon group="lot" code={lot.status} />} description={`Mã ${lot.code}, ${lot.grade}. ${deliveryText(lot.from, lot.to, TODAY).text}.`} crumbs={[{ label: "Chợ nông sản", to: "/mau/buyer/market" }]} />
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <SectionCard title="Điều kiện chào bán">
            <div className="flex gap-5 max-sm:flex-col">
              <PhotoGallery name={lot.product} photos={lot.photos} className="min-w-0 shrink-0 sm:w-64" />
              <div className="flex-1"><DetailList items={lotTerms(lot)} /></div>
            </div>
          </SectionCard>
          <SectionCard title="Người bán" description="Farmora đã kiểm tra những mục có dấu xanh.">
            <DetailList items={[["Tên", <span className="flex items-center gap-2">{lot.seller} <IdentityIcon /></span>], ["Vườn trồng", <span className="flex items-center gap-2">{lot.province} <OriginIcon origin={lot.origin} /></span>], ["Đơn đã hoàn tất", "14 đơn"], ["Đơn có sự cố", "1 đơn đang xử lý"]]} />
          </SectionCard>
          <SectionCard title="Sau khi bạn đặt mua">
            <ol className="flex list-decimal flex-col gap-1 pl-5">{AFTER_ORDER.map((step) => <li key={step}>{step}</li>)}</ol>
          </SectionCard>
        </div>
        <SectionCard tone="leaf" title="Đặt mua" className="lg:sticky lg:top-20">
          <OrderPanel lot={lot} />
        </SectionCard>
      </div>
    </>
  )
}

/** So sánh báo giá theo điều kiện của yêu cầu: người mua chọn, hệ thống không tự xếp hạng thay. */
export function DemandDetail() {
  const [winner, setWinner] = useState<string>()
  const columns: Column<Proposal>[] = [
    { key: "seller", header: "Người bán", mobile: "title", sort: (row) => row.seller, cell: (row) => <CellPair main={row.seller} sub={`${row.province}, ${row.orders} đơn đã hoàn tất`} /> },
    { key: "origin", header: "Nguồn gốc", cell: (row) => <OriginIcon origin={row.origin} /> },
    { key: "price", header: "Đơn giá", measure: { kind: "price", value: (row) => row.price, note: (row, units) => ({ text: `Thấp hơn tối đa ${units.number("price", DEMAND.max - row.price)}` }) } },
    { key: "kg", header: "Khối lượng", measure: { kind: "weight", value: (row) => row.kg, note: (row, units) => (row.kg < DEMAND.kg ? { text: `Thiếu ${units.number("weight", DEMAND.kg - row.kg)}`, tone: "warning" } : { text: "Đủ" }) } },
    { key: "date", header: "Ngày giao", align: "right", sort: (row) => row.date, cell: (row) => <CellPair main={formatDate(row.date)} sub={`Sớm hơn hạn ${daysBetween(row.date, DEMAND.by)} ngày`} /> },
    { key: "total", header: "Thành tiền", measure: { kind: "money", value: (row) => row.price * row.kg, strong: true } },
    {
      key: "pick", header: "Chọn", align: "right", mobile: "action",
      cell: (row) => winner ? (winner === row.id ? <StatusBadge group="demand" code="AWARDED" /> : <span className="text-muted-foreground">Đã đóng</span>) : (
        <ConfirmDialog
          trigger={<Button variant="outline" size="sm" aria-label={`Chọn ${row.seller}`}>Chọn</Button>}
          title={`Chọn ${row.seller}?`}
          description="Đơn hàng được tạo ngay và các báo giá còn lại sẽ đóng."
          confirmLabel="Chọn người bán"
          facts={[["Đơn giá", formatPrice(row.price)], ["Khối lượng", formatKg(row.kg)], ["Ngày giao", formatDate(row.date)], ["Tổng tiền", formatMoney(row.price * row.kg)]]}
          onConfirm={() => {
            setWinner(row.id)
            toast.success("Đã tạo đơn hàng DH-1048")
          }}
        />
      ),
    },
  ]
  return (
    <>
      <PageHeader
        title={`Yêu cầu mua ${DEMAND.code}`}
        accent={DEMAND.code}
        badge={<><StatusBadge group="demand" code={winner ? "AWARDED" : "OPEN"} />{!winner && <Countdown until={TODAY_END} />}</>}
        description={`${formatKg(DEMAND.kg)} ${DEMAND.product}. Nhận báo giá tới ${formatDateTime(DEMAND.closes)}.`}
        actions={!winner && <ReasonDialog trigger={<Button variant="outline">Dừng yêu cầu</Button>} title="Dừng yêu cầu mua này?" description="Mọi báo giá đang chờ sẽ đóng và không mở lại được." confirmLabel="Dừng yêu cầu" danger reader="Người bán đã báo giá" onConfirm={() => toast.warning("Đã dừng yêu cầu mua")} />}
      />
      <div className="flex flex-col gap-4">
        <SectionCard tone="soft" title="Điều kiện bạn đưa ra">
          <DetailList columns={4} items={[["Phẩm cấp", DEMAND.grade], ["Khối lượng", formatKg(DEMAND.kg)], ["Giá tối đa", formatPrice(DEMAND.max)], ["Ngân sách tối đa", formatMoney(DEMAND.max * DEMAND.kg)], ["Cần giao trước", formatDate(DEMAND.by)], ["Nơi nhận", DEMAND.place]]} />
        </SectionCard>
        <SectionCard flush title={`Báo giá nhận được (${PROPOSALS.length})`} description="Dòng chữ nhỏ cho biết báo giá lệch bao nhiêu so với điều kiện của bạn. Bấm tên cột để sắp xếp." action={<UnitSwitch />}>
          <div className="px-4 pt-2 pb-3"><PriceAxis offers={PROPOSALS} max={DEMAND.max} winner={winner} /></div>
           <DataTable bare caption="Báo giá nhận được" columns={columns} rows={PROPOSALS} rowKey={(row) => row.id} />
        </SectionCard>
      </div>
    </>
  )
}
