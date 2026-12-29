import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { CalendarRange, List, Plus } from "lucide-react"
import type { DateRange } from "react-day-picker"
import { toast } from "sonner"
import harvest from "@/assets/hero-harvest.jpg"
import { formatDate, formatDateTime, formatDay, formatKg, formatPrice, formatMoney } from "@/lib/format"
import { STATUS } from "@/lib/status"
import { deliveryText, dueText } from "@/lib/time"
import { DEMANDS, MY_LOTS, ordersOf, PRODUCTS, PROVINCES, TODAY, type Demand, type Lot } from "@/sample/data"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Block, DeliverySchedule, ProcessBar, TermsCompare, WorkList, type ScheduleRow, type Term } from "@/components/farmora/business"
import { ProductCell } from "@/components/farmora/crop-art"
import { Hero } from "@/components/farmora/hero"
import { LotPicture } from "@/components/farmora/lot-card"
import { MatchPair } from "@/components/farmora/market-match"
import { Route } from "@/components/farmora/route"
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table"
import { UnitSwitch } from "@/components/farmora/unit-switch"
import { KG, PACK_NAMES, packText, priceBoth, priceIn, switchUnit, toKg, toPrice, unitOf, unitsFor, weightBoth, weightIn, type Measure } from "@/lib/units"
import { DateRangePicker } from "@/components/farmora/date-picker"
import { DetailList, EmptyState, Notice, QuantityMeter, SectionCard } from "@/components/farmora/display"
import { FileUpload } from "@/components/farmora/file-upload"
import { FilterBar, nextDays, optionsOf, useFilters, type Filter } from "@/components/farmora/filter-bar"
import { Combobox, FormField, FormSection, NumberInput, UnitInput } from "@/components/farmora/form"
import { PageHeader } from "@/components/farmora/page-header"
import { RecordSheet } from "@/components/farmora/record-sheet"
import { StatusBadge, StatusIcon, ToneBadge } from "@/components/farmora/status-badge"
import { orderColumns } from "./orders"

const left = (lot: Lot) => lot.total - lot.sold
const sum = <Row,>(rows: Row[], read: (row: Row) => number) => rows.reduce((total, row) => total + read(row), 0)
const lotLink = (lot: Lot) => (lot.status === "DRAFT" ? "/mau/supplier/lots/new" : "/mau/supplier/lots/detail")
const schedule = (lots: Lot[]): ScheduleRow[] => lots.map((lot) => ({ id: lot.code, name: `${lot.product}, ${lot.grade}`, from: lot.from, to: lot.to, total: lot.total, sold: lot.sold, draft: lot.status === "DRAFT", href: lotLink(lot) }))

/** Lô phù hợp nhất với một yêu cầu, và từng điều kiện khớp hay lệch. */
function fit(demand: Demand): { lot?: Lot; terms: Term[]; result: string; tone: "success" | "warning" | "neutral" } {
  const lot = MY_LOTS.filter((item) => item.product === demand.product && left(item) > 0).sort((a, b) => Number(b.grade === demand.grade) - Number(a.grade === demand.grade) || left(b) - left(a))[0]
  if (!lot) return { terms: [], result: "Chưa có hàng này", tone: "neutral" }
  const short = demand.kg - left(lot)
  const terms: Term[] = [
    { label: "Phẩm cấp", need: demand.grade, have: lot.grade, ok: lot.grade === demand.grade, note: "Khác phẩm cấp" },
    { label: "Khối lượng", need: formatKg(demand.kg), have: formatKg(left(lot)), ok: short <= 0, note: `Thiếu ${formatKg(short)}` },
    { label: "Đơn giá", need: `Tối đa ${formatPrice(demand.max)}`, have: formatPrice(lot.price), ok: lot.price <= demand.max, note: `Cao hơn ${formatMoney(lot.price - demand.max)}` },
    { label: "Ngày giao", need: `Trước ${formatDate(demand.by)}`, have: `Từ ${formatDate(lot.from)}`, ok: lot.from <= demand.by, note: "Không kịp" },
  ]
  const miss = terms.filter((term) => !term.ok)
  return { lot, terms, result: miss.length ? miss.map((term) => term.note).join(", ") : "Đáp ứng đủ", tone: miss.length ? "warning" : "success" }
}

export function SupplierHome() {
  const selling = MY_LOTS.filter((lot) => lot.status === "PUBLISHED" || lot.status === "PARTIAL")
  const fitting = DEMANDS.filter((demand) => fit(demand).lot)
  const orders = ordersOf("supplier")
  const at = (step: number) => orders.filter((order) => order.step === step && !order.disputed)
  const worth = (step: number) => formatMoney(sum(at(step), (order) => order.kg * order.price))
  const best = DEMANDS[0]
  const match = fit(best)
  return (
    <>
      <Hero
        title="Chào anh Hòa, GreenBasket đang tìm 2.000 kg xoài"
        accent="2.000 kg xoài"
        lead={`Bạn có đủ hàng và đúng giá. Yêu cầu đóng lúc ${formatDateTime(best.closes)}.`}
        photo={harvest}
        position="60% 30%"
        actions={<><Button asChild><Link to="/mau/supplier/demands">Báo giá ngay</Link></Button><Button asChild variant="outline"><Link to="/mau/supplier/lots/new"><Plus /> Đăng nguồn hàng</Link></Button></>}
      >
        <ProcessBar
          label="Quy trình bán hàng"
          stages={[
            { label: "Đang chào bán", count: `${selling.length} nguồn hàng`, detail: `Còn bán được ${formatKg(sum(selling, left))}`, to: "/mau/supplier/lots", action: "Quản lý hàng" },
            { label: "Chờ bạn báo giá", count: `${fitting.length} yêu cầu`, detail: `Cần tổng cộng ${formatKg(sum(fitting, (demand) => demand.kg))}`, todo: "1 yêu cầu đóng hôm nay", to: "/mau/supplier/demands", action: "Báo giá" },
            { label: "Đang giao", count: `${at(1).length} đơn`, detail: worth(1), to: "/mau/supplier/orders", action: "Theo dõi đơn" },
            { label: "Chờ xác nhận tiền", count: `${at(3).length} đơn`, detail: worth(3), todo: "Đối chiếu tài khoản", to: "/mau/supplier/orders/DH-1042", action: "Xác nhận" },
            { label: "Hoàn tất trong tháng", count: `${at(4).length} đơn`, detail: worth(4), to: "/mau/supplier/orders", action: "Xem lịch sử" },
          ]}
        />
      </Hero>
      <div className="flex flex-col gap-6">
        <WorkList
          today={TODAY}
          items={[
            { id: "1", task: "Báo giá cho yêu cầu mua", reason: "2.000 kg Xoài Cát Hòa Lộc, bạn đáp ứng đủ", ref: "YC-0218", partner: "Siêu thị GreenBasket", value: 78000000, due: TODAY, to: "/mau/supplier/demands", action: "Xem yêu cầu" },
            { id: "2", task: "Xác nhận đã nhận tiền", reason: "Người mua báo đã chuyển lúc 10:30", ref: "DH-1042", partner: "Siêu thị GreenBasket", value: 37000000, due: "2026-12-30", to: "/mau/supplier/orders/DH-1042", action: "Mở đơn" },
            { id: "3", task: "Hoàn thiện bản nháp", reason: "4.000 kg Xoài Đài Loan, còn thiếu ảnh hàng", ref: "SL-0319", partner: "Chưa có", to: "/mau/supplier/lots/new", action: "Viết tiếp" },
          ]}
        />
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <SectionCard className="lg:col-span-2" title="Cơ hội phù hợp nhất" description={`Hệ thống đối chiếu yêu cầu ${best.code} với nguồn hàng ${match.lot!.code} của bạn.`}>
            <MatchPair
              product={best.product}
              need={{ role: "Người mua cần", who: best.buyer, value: formatKg(best.kg), note: best.place }}
              have={{ role: "Bạn đang có", who: match.lot!.product, value: formatKg(left(match.lot!)), note: match.lot!.province }}
              terms={match.terms}
              actions={<><QuoteSheet demand={best} main onSent={() => undefined} /><Button asChild variant="outline"><Link to="/mau/supplier/demands">Xem {DEMANDS.length - 1} yêu cầu khác</Link></Button></>}
            />
          </SectionCard>
          <div className="flex flex-col gap-4">
            <SectionCard tone="soft" title="Chuyến hàng đang đi" description={`${at(1)[0].code}, ${formatKg(at(1)[0].kg)} ${at(1)[0].product}`}>
              <Route from="Đồng Tháp" to="TP. Hồ Chí Minh" percent={64} />
              <div className="mt-3"><DetailList columns={1} items={[["Dự kiến tới", "16:30 hôm nay"], ["Người nhận", at(1)[0].buyer]]} /></div>
              <Button asChild variant="outline" size="sm" className="mt-3"><Link to="/mau/supplier/orders/DH-1045">Mở đơn</Link></Button>
            </SectionCard>
            <SectionCard title="Hồ sơ người bán" description="Hồ sơ càng đủ, người mua càng dễ lọc thấy bạn.">
              <DetailList columns={1} items={[
                ["Danh tính", <ToneBadge tone="success">Đã xác minh</ToneBadge>],
                ["Vườn tại Đồng Tháp", <ToneBadge tone="success">Đã đối chiếu</ToneBadge>],
                ["Chứng nhận VietGAP", <ToneBadge tone="neutral">Chưa bổ sung</ToneBadge>],
              ]} />
              <Button asChild variant="outline" size="sm" className="mt-3"><Link to="/mau/supplier/verification">Bổ sung giấy tờ</Link></Button>
            </SectionCard>
          </div>
        </div>
        <SectionCard title="Lịch mùa hàng" description="Nguồn hàng nào giao được ngày nào, đã có đơn bao nhiêu và còn bán được bao nhiêu." action={<Button asChild variant="outline" size="sm"><Link to="/mau/supplier/lots">Quản lý nguồn hàng</Link></Button>}>
          <DeliverySchedule rows={schedule(MY_LOTS)} today={TODAY} />
        </SectionCard>
      </div>
    </>
  )
}

const LOT_COLUMNS: Column<Lot>[] = [
  { key: "name", header: "Nguồn hàng", mobile: "title", sort: (lot) => lot.product, cell: (lot) => <ProductCell name={lot.product} sub={`${lot.code}, ${lot.grade}`} /> },
  { key: "status", header: "Trạng thái", mobile: "corner", cell: (lot) => <StatusIcon group="lot" code={lot.status} /> },
  { key: "price", header: "Đơn giá", measure: { kind: "price", value: (lot) => lot.price, declared: unitOf } },
  { key: "total", header: "Đăng bán", measure: { kind: "weight", value: (lot) => lot.total, declared: unitOf, sum: true } },
  { key: "sold", header: "Đã đặt", measure: { kind: "weight", value: (lot) => lot.sold, sum: true } },
  { key: "left", header: "Còn lại", measure: { kind: "weight", value: left, sum: true, strong: true } },
  { key: "date", header: "Thời gian giao", sort: (lot) => lot.to, cell: (lot) => { const when = deliveryText(lot.from, lot.to, TODAY); return <CellPair main={`${formatDay(lot.from)} – ${formatDay(lot.to)}`} sub={when.text} tone={when.soon && left(lot) > 0 ? "warning" : undefined} /> } },
  { key: "open", header: "Thao tác", align: "right", mobile: "action", cell: (lot) => <Button asChild variant="outline" size="sm"><Link to={lotLink(lot)} aria-label={`${lot.status === "DRAFT" ? "Viết tiếp" : "Xem"} ${lot.code}`}>{lot.status === "DRAFT" ? "Viết tiếp" : "Xem"}</Link></Button> },
]

const LOT_FILTERS: Filter<Lot>[] = [
  { key: "status", label: "Trạng thái", group: "Tình trạng bán", options: (["PUBLISHED", "PARTIAL", "SOLD_OUT", "DRAFT"] as const).map((code) => ({ value: code, label: STATUS.lot[code].label, test: (lot: Lot) => lot.status === code })) },
  { key: "product", label: "Nông sản", group: "Hàng hóa", options: optionsOf(MY_LOTS, (lot) => lot.product) },
  { key: "grade", label: "Phẩm cấp", group: "Hàng hóa", options: optionsOf(MY_LOTS, (lot) => lot.grade) },
  { key: "ends", label: "Ngày giao cuối", group: "Tình trạng bán", date: (lot) => [lot.to, lot.to], options: [nextDays(TODAY, 7, "Trong 7 ngày tới"), nextDays(TODAY, 14, "Trong 14 ngày tới")] },
]

export function SupplierLots() {
  const { rows, bar } = useFilters(MY_LOTS, (lot) => `${lot.product} ${lot.code}`, LOT_FILTERS)
  return (
    <>
      <PageHeader title="Nguồn hàng" accent="hàng" description="Hàng bạn đăng bán, khối lượng đã có đơn đặt và khối lượng còn bán được." actions={<Button asChild><Link to="/mau/supplier/lots/new"><Plus /> Đăng nguồn hàng</Link></Button>} />
      <FilterBar {...bar} placeholder="Tên hoặc mã nguồn hàng" noun="nguồn hàng" tools={<UnitSwitch />} />
      {rows.length ? (
        <Tabs defaultValue="list">
          <TabsList>
            <TabsTrigger value="list"><List /> Danh sách</TabsTrigger>
            <TabsTrigger value="schedule"><CalendarRange /> Lịch giao hàng</TabsTrigger>
          </TabsList>
          <TabsContent value="list"><DataTable caption="Danh sách nguồn hàng" columns={LOT_COLUMNS} rows={rows} rowKey={(lot) => lot.code} /></TabsContent>
          <TabsContent value="schedule"><SectionCard title="Lịch giao hàng" description="Khoảng ngày bạn giao được từng nguồn hàng trong 4 tuần tới."><DeliverySchedule rows={schedule(rows)} today={TODAY} /></SectionCard></TabsContent>
        </Tabs>
      ) : (
        <EmptyState title="Không có nguồn hàng phù hợp" description="Thử từ khóa khác hoặc bỏ bớt bộ lọc." action={<Button variant="outline" onClick={bar.onClear}>Xóa lọc</Button>} />
      )}
    </>
  )
}

const DEMAND_FILTERS: Filter<Demand>[] = [
  { key: "fit", label: "Khả năng đáp ứng", options: [["success", "Đáp ứng đủ"], ["warning", "Còn điều kiện lệch"], ["neutral", "Chưa có hàng"]].map(([value, label]) => ({ value, label, test: (demand: Demand) => fit(demand).tone === value })) },
  { key: "product", label: "Nông sản", options: optionsOf(DEMANDS, (demand) => demand.product) },
  { key: "closes", label: "Hạn báo giá", date: (demand) => [demand.closes, demand.closes], options: [nextDays(TODAY, 0, "Đóng hôm nay"), nextDays(TODAY, 3, "Trong 3 ngày tới")] },
]

/** Yêu cầu mua của các bên, đối chiếu sẵn với nguồn hàng của người bán. */
export function SupplierDemands() {
  const { rows, bar } = useFilters(DEMANDS, (demand) => `${demand.code} ${demand.product} ${demand.buyer}`, DEMAND_FILTERS)
  const [quoted, setQuoted] = useState<string[]>([])
  const columns: Column<Demand>[] = [
    { key: "code", header: "Yêu cầu", mobile: "title", sort: (row) => row.product, cell: (row) => <ProductCell name={row.product} sub={`${row.code}, ${row.grade}`} /> },
    { key: "buyer", header: "Người mua", sort: (row) => row.buyer, cell: (row) => <CellPair main={row.buyer} sub={row.place} /> },
    { key: "kg", header: "Cần mua", measure: { kind: "weight", value: (row) => row.kg, declared: unitOf } },
    { key: "max", header: "Giá tối đa", measure: { kind: "price", value: (row) => row.max, declared: unitOf } },
    { key: "by", header: "Giao trước", sort: (row) => row.by, cell: (row) => formatDate(row.by) },
    { key: "closes", header: "Hạn báo giá", sort: (row) => row.closes, cell: (row) => { const due = dueText(row.closes, TODAY); return <CellPair main={formatDateTime(row.closes)} sub={due.text} tone={due.text === "Hôm nay" ? "warning" : undefined} /> } },
    { key: "fit", header: "Khả năng đáp ứng", cell: (row) => { const { result, tone } = fit(row); return <ToneBadge tone={tone}>{result}</ToneBadge> } },
    { key: "go", header: "Thao tác", align: "right", mobile: "action", cell: (row) => quoted.includes(row.code) ? <ToneBadge tone="info">Đã báo giá</ToneBadge> : fit(row).lot ? <QuoteSheet demand={row} onSent={() => setQuoted((now) => [...now, row.code])} /> : <Button asChild size="sm" variant="ghost"><Link to="/mau/supplier/lots/new" aria-label={`Đăng hàng cho ${row.code}`}>Đăng hàng</Link></Button> },
  ]
  return (
    <>
      <PageHeader title="Yêu cầu mua" accent="mua" description="Người mua đăng nhu cầu, bạn gửi báo giá. Mỗi yêu cầu đã được đối chiếu với nguồn hàng của bạn." />
      <FilterBar {...bar} placeholder="Nông sản, người mua hoặc mã" noun="yêu cầu" tools={<UnitSwitch />} />
      {rows.length ? <DataTable caption="Yêu cầu mua" columns={columns} rows={rows} rowKey={(row) => row.code} /> : <EmptyState title="Không có yêu cầu phù hợp" description="Thử từ khóa khác hoặc bỏ bớt bộ lọc." action={<Button variant="outline" onClick={bar.onClear}>Xóa lọc</Button>} />}
    </>
  )
}

function QuoteSheet({ demand, onSent, main }: { demand: Demand; onSent: () => void; /** Nút chính của khối, thay vì nút nhỏ trong bảng. */ main?: boolean }) {
  const { lot, terms, result, tone } = fit(demand)
  const units = unitsFor(lot!.pack)
  const [amount, setAmount] = useState<Measure>({ amount: Math.min(demand.kg, left(lot!)), unit: "kg" })
  const [asking, setAsking] = useState<Measure>({ amount: Math.min(lot!.price, demand.max), unit: "kg" })
  const kg = toKg(amount, units)
  const price = toPrice(asking, units)
  const [open, setOpen] = useState(false)
  const kgError = !kg ? "Nhập khối lượng." : kg > left(lot!) ? `Bạn chỉ còn ${formatKg(left(lot!))}.` : undefined
  const priceError = !price ? "Nhập đơn giá." : price > demand.max ? `Vượt giá tối đa ${formatPrice(demand.max)}.` : undefined
  return (
    <RecordSheet
      open={open}
      onOpenChange={setOpen}
      trigger={<Button size={main ? "default" : "sm"} variant={main ? "default" : "outline"} aria-label={`Báo giá ${demand.code}`}>Báo giá</Button>}
      title={`Báo giá ${demand.code}`}
      description={`${demand.buyer}, hạn ${formatDateTime(demand.closes)}`}
      badge={<ToneBadge tone={tone}>{result}</ToneBadge>}
      footer={
        <>
          <Button variant="outline" onClick={() => setOpen(false)}>Đóng</Button>
          <Button disabled={!!kgError || !!priceError} onClick={() => { setOpen(false); onSent(); toast.success("Đã gửi báo giá", { description: `${demand.buyer} sẽ chọn sau ${formatDateTime(demand.closes)}.` }) }}>Gửi báo giá</Button>
        </>
      }
    >
      <Block title="Đối chiếu điều kiện"><TermsCompare needLabel="Người mua cần" haveLabel={`Bạn có (${lot!.code})`} terms={terms} /></Block>
      <Block title="Báo giá của bạn">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Khối lượng" hint={`${amount.unit !== "kg" && kg ? `Bằng ${formatKg(kg)}. ` : ""}Yêu cầu ${formatKg(demand.kg)}.`} error={kgError}>{(control) => <UnitInput {...control} kind="weight" units={units} value={amount} onChange={setAmount} />}</FormField>
          <FormField label="Đơn giá" hint={price ? `${asking.unit !== "kg" ? `Bằng ${formatPrice(price)}. ` : ""}${price === demand.max ? "Bằng giá tối đa." : `Thấp hơn giá tối đa ${formatPrice(demand.max - price)}.`}` : undefined} error={priceError}>{(control) => <UnitInput {...control} kind="price" units={units} value={asking} onChange={setAsking} />}</FormField>
        </div>
      </Block>
      <div className="rounded-lg bg-muted p-3"><DetailList columns={1} items={[["Giao tại", demand.place], ["Giao trước", formatDate(demand.by)], ["Tổng giá trị báo giá", kg && price ? formatMoney(Math.round(kg * price)) : "Chưa có"]]} /></div>
      <p className="text-sm text-muted-foreground">Người mua chọn báo giá của bạn thì đơn hàng được tạo ngay với đúng các điều kiện này.</p>
    </RecordSheet>
  )
}

export function LotForm() {
  const navigate = useNavigate()
  const [product, setProduct] = useState("")
  const [grade, setGrade] = useState("1")
  const [packName, setPackName] = useState("none")
  const [packKg, setPackKg] = useState<number | null>(10)
  const [amount, setAmount] = useState<Measure>({ amount: null, unit: "kg" })
  const [asking, setAsking] = useState<Measure>({ amount: null, unit: "kg" })
  const pack = packName === "none" || !packKg ? undefined : { name: packName, kg: packKg }
  const units = unitsFor(pack)
  const kg = toKg(amount, units)
  const price = toPrice(asking, units)
  /** Bỏ quy cách đóng gói thì ô đang tính theo thùng phải về lại kg. */
  const changePack = (name: string, weight: number | null) => {
    if (name === "none" || !weight) {
      if (amount.unit === "pack") setAmount(switchUnit(amount, "kg", units, "weight"))
      if (asking.unit === "pack") setAsking(switchUnit(asking, "kg", units, "price"))
    }
    setPackName(name)
    setPackKg(weight)
  }
  const [dates, setDates] = useState<DateRange>()
  const [place, setPlace] = useState("")
  const [photo, setPhoto] = useState<File | null>(null)
  const [note, setNote] = useState("")
  const [checked, setChecked] = useState(false)
  const found: Record<string, string | undefined> = {
    product: product ? undefined : "Chọn loại nông sản.",
    pack: packName === "none" || packKg ? undefined : "Nhập khối lượng tịnh lớn hơn 0.",
    kg: kg ? undefined : "Nhập khối lượng lớn hơn 0.",
    price: price ? undefined : "Nhập giá lớn hơn 0.",
    dates: dates?.from && dates.to ? undefined : "Chọn ngày bắt đầu và ngày cuối.",
    place: place ? undefined : "Chọn tỉnh giao hàng.",
    photo: photo ? undefined : "Thêm ít nhất một ảnh hàng thật.",
  }
  const count = Object.values(found).filter(Boolean).length
  const error = (key: string) => (checked ? found[key] : undefined)
  const declared = ({ unit }: Measure) => units.find((item) => item.code === unit) ?? KG
  const label = PRODUCTS.find((item) => item.value === product)?.label
  const [preview, setPreview] = useState<string>()
  const pickPhoto = (file: File | null) => {
    if (preview) URL.revokeObjectURL(preview)
    setPreview(file?.type.startsWith("image/") ? URL.createObjectURL(file) : undefined)
    setPhoto(file)
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        setChecked(true)
        if (count) {
          requestAnimationFrame(() => document.querySelector<HTMLElement>("main [aria-invalid=true]")?.focus())
          return
        }
        toast.success("Đã đăng nguồn hàng", { description: "Người mua nhìn thấy hàng của bạn từ bây giờ." })
        navigate("/mau/supplier/lots")
      }}
    >
      <PageHeader title="Đăng nguồn hàng" accent="nguồn hàng" description="Sau khi đăng, người mua đặt trực tiếp hoặc bạn dùng nguồn hàng này để báo giá cho các yêu cầu mua." crumbs={[{ label: "Nguồn hàng", to: "/mau/supplier/lots" }]} />
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          {checked && count > 0 && <Notice tone="danger" title={`Còn ${count} thông tin cần sửa`}>Xem các ô có dòng chữ đỏ bên dưới.</Notice>}
          <FormSection title="Hàng bán" description="Loại, chất lượng, khối lượng và giá.">
            <FormField label="Loại nông sản" error={error("product")} className="sm:col-span-2">
              {(control) => <Combobox {...control} options={PRODUCTS} value={product} onChange={setProduct} placeholder="Chọn nông sản" searchPlaceholder="Gõ tên, ví dụ: xoai" />}
            </FormField>
            <fieldset className="sm:col-span-2">
              <legend className="mb-2 font-medium">Phẩm cấp</legend>
              <RadioGroup value={grade} onValueChange={setGrade} className="grid gap-3 sm:grid-cols-3">
                {[["1", "Loại 1", "Đều trái, vỏ đẹp"], ["2", "Loại 2", "Vết nhỏ trên vỏ"], ["3", "Loại 3", "Dùng để chế biến"]].map(([value, name, hint]) => (
                  <Label key={value} className="items-start rounded-lg border border-input bg-card p-3 has-data-checked:border-primary has-data-checked:bg-accent">
                    <RadioGroupItem value={value} className="mt-0.5" />
                    <span>
                      {name}
                      <span className="mt-0.5 block text-sm font-normal text-muted-foreground">{hint}</span>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
            </fieldset>
            <FormField label="Đóng gói" className={packName === "none" ? "sm:col-span-2" : undefined}>
              {(control) => (
                <Select value={packName} onValueChange={(name) => changePack(name, packKg ?? 10)}>
                  <SelectTrigger {...control} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="none">{packText()}</SelectItem>{PACK_NAMES.map((name) => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent>
                </Select>
              )}
            </FormField>
            {packName !== "none" && (
              <FormField label={`Mỗi ${packName.toLowerCase()} nặng`} hint="Khối lượng tịnh, không tính bao bì." error={error("pack")}>
                {(control) => <NumberInput {...control} unit="kg" value={packKg} onChange={(weight) => changePack(packName, weight)} />}
              </FormField>
            )}
            <FormField label="Khối lượng" hint={kg && amount.unit !== "kg" ? `Bằng ${formatKg(kg)}.` : kg && pack ? `Bằng ${weightIn(kg, units.at(-1)!)}.` : undefined} error={error("kg")}>
              {(control) => <UnitInput {...control} kind="weight" units={units} placeholder="Ví dụ: 2.000" value={amount} onChange={setAmount} />}
            </FormField>
            <FormField label="Giá bán" hint={price && asking.unit !== "kg" ? `Bằng ${formatPrice(price)}.` : price && pack ? `Bằng ${priceIn(price, units.at(-1)!)}.` : undefined} error={error("price")}>
              {(control) => <UnitInput {...control} kind="price" units={units} placeholder="Ví dụ: 35.000" value={asking} onChange={setAsking} />}
            </FormField>
          </FormSection>
          <FormSection title="Điều kiện giao hàng" description="Người mua chỉ đặt được ngày nằm trong khoảng này.">
            <FormField label="Có thể giao trong khoảng" error={error("dates")}>
              {(control) => <DateRangePicker {...control} value={dates} onChange={setDates} disabled={{ before: new Date() }} />}
            </FormField>
            <FormField label="Giao tại tỉnh" error={error("place")}>
              {(control) => <Combobox {...control} options={PROVINCES} value={place} onChange={setPlace} placeholder="Chọn tỉnh" searchPlaceholder="Gõ tên tỉnh" />}
            </FormField>
          </FormSection>
          <FormSection title="Ảnh và ghi chú">
            <div className="sm:col-span-2">
              <FileUpload label="Ảnh hàng" hint="Chụp hàng thật, đủ sáng. Tối đa 10 MB." file={photo} onChange={pickPhoto} error={error("photo")} />
            </div>
            <FormField label="Ghi chú" optional className="sm:col-span-2">
              {(control) => <Textarea {...control} rows={3} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Cách đóng gói, yêu cầu vận chuyển…" />}
            </FormField>
          </FormSection>
        </div>
        <SectionCard tone="soft" title="Tóm tắt tin bán" description="Người mua sẽ thấy đúng những thông tin này." className="lg:sticky lg:top-20">
          <div className="flex flex-col gap-4">
            <LotPicture name={label ?? ""} image={preview} className="h-28 rounded-lg" />
            <DetailList columns={1} items={[
              ["Nông sản", label ?? "Chưa chọn"],
              ["Phẩm cấp", `Loại ${grade}`],
              ["Đóng gói", packText(pack)],
              ["Khối lượng", kg ? weightBoth(kg, declared(amount)) : "Chưa nhập"],
              ["Đơn giá", price ? priceBoth(price, declared(asking)) : "Chưa nhập"],
              ["Giao trong khoảng", dates?.from && dates.to ? `${formatDay(dates.from)} – ${formatDay(dates.to)}` : "Chưa chọn"],
              ["Nơi giao", PROVINCES.find((item) => item.value === place)?.label ?? "Chưa chọn"],
              ["Nhãn nguồn gốc", "Đã đối chiếu"],
            ]} />
            <div className="flex items-baseline justify-between gap-3 border-t pt-3">
              <span className="font-medium">Tổng giá trị</span>
              <span className="tabular text-lg font-semibold">{kg && price ? formatMoney(Math.round(kg * price)) : "Chưa có"}</span>
            </div>
            <div className="flex flex-col gap-2">
              <Button type="submit">Đăng bán</Button>
              <Button type="button" variant="outline" onClick={() => toast.success("Đã lưu bản nháp")}>Lưu bản nháp</Button>
            </div>
          </div>
        </SectionCard>
      </div>
    </form>
  )
}

export function SupplierLotDetail() {
  const lot = MY_LOTS[0]
  const orders = ordersOf("supplier").filter((order) => order.product === lot.product && order.price === lot.price)
  return (
    <>
      <PageHeader title={lot.product} accent={lot.product.replace(/^\S+ /, "")} badge={<StatusIcon group="lot" code={lot.status} />} description={`Mã ${lot.code}, ${lot.grade}. ${deliveryText(lot.from, lot.to, TODAY).text}.`} crumbs={[{ label: "Nguồn hàng", to: "/mau/supplier/lots" }]} actions={<Button variant="outline" onClick={() => toast.warning("Đã tạm ngừng bán")}>Tạm ngừng bán</Button>} />
      <div className="flex flex-col gap-4">
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <SectionCard title="Điều kiện chào bán" className="lg:col-span-2">
            <DetailList items={[["Phẩm cấp", lot.grade], ["Đơn giá", priceBoth(lot.price, unitOf(lot))], ["Giao trong khoảng", `${formatDate(lot.from)} – ${formatDate(lot.to)}`], ["Nơi giao", lot.province], ["Đặt tối thiểu", weightBoth(lot.min, unitOf(lot))], ["Đóng gói", packText(lot.pack)]]} />
          </SectionCard>
          <SectionCard title="Cân đối khối lượng">
            <div className="flex flex-col gap-3">
              <QuantityMeter sold={lot.sold} total={lot.total} />
              <DetailList columns={1} items={[["Đăng bán", weightBoth(lot.total, unitOf(lot))], ["Đã có đơn đặt", weightBoth(lot.sold, unitOf(lot))], ["Còn bán được", weightBoth(left(lot), unitOf(lot))]]} />
            </div>
          </SectionCard>
        </div>
        <SectionCard flush title="Đơn đặt từ nguồn hàng này"><DataTable bare caption="Đơn đặt" columns={orderColumns("supplier")} rows={orders} rowKey={(order) => order.code} /></SectionCard>
      </div>
    </>
  )
}

export function VerificationForm() {
  const [sent, setSent] = useState(false)
  const [checked, setChecked] = useState(false)
  const [form, setForm] = useState({ name: "", idNumber: "", phone: "", province: "", crop: "" })
  const [area, setArea] = useState<number | null>(null)
  const [front, setFront] = useState<File | null>(null)
  const [back, setBack] = useState<File | null>(null)
  const [land, setLand] = useState<File | null>(null)
  const [agree, setAgree] = useState(false)
  const set = (key: keyof typeof form) => (value: string) => setForm((now) => ({ ...now, [key]: value }))
  const found: Record<string, string | undefined> = {
    name: form.name.trim() ? undefined : "Nhập họ tên như trên CCCD.",
    idNumber: /^\d{12}$/.test(form.idNumber) ? undefined : "Số CCCD gồm 12 chữ số.",
    phone: /^0\d{9}$/.test(form.phone) ? undefined : "Số điện thoại gồm 10 số, bắt đầu bằng 0.",
    province: form.province ? undefined : "Chọn tỉnh có vườn.",
    area: area ? undefined : "Nhập diện tích lớn hơn 0.",
    crop: form.crop ? undefined : "Chọn cây trồng chính.",
    front: front ? undefined : "Thêm ảnh mặt trước.",
    back: back ? undefined : "Thêm ảnh mặt sau.",
    agree: agree ? undefined : "Bạn cần đồng ý để điều phối viên xem giấy tờ.",
  }
  const count = Object.values(found).filter(Boolean).length
  const error = (key: string) => (checked ? found[key] : undefined)

  if (sent)
    return (
      <>
        <PageHeader title="Hồ sơ xác minh" accent="xác minh" badge={<StatusBadge group="verification" code="SUBMITTED" />} />
        <EmptyState title="Đã gửi hồ sơ" description="Điều phối viên đang kiểm tra. Bạn sẽ nhận thông báo khi có kết quả và vẫn xem được chợ trong lúc chờ." action={<Button variant="outline" onClick={() => setSent(false)}>Xem lại hồ sơ</Button>} />
      </>
    )

  return (
    <form
      noValidate
      className="mx-auto max-w-3xl"
      onSubmit={(event) => {
        event.preventDefault()
        setChecked(true)
        if (!count) return setSent(true)
        requestAnimationFrame(() => document.querySelector<HTMLElement>("main [aria-invalid=true]")?.focus())
      }}
    >
      <PageHeader title="Xác minh để bán hàng" accent="bán hàng" badge={<StatusBadge group="verification" code="NOT_SUBMITTED" />} description="Gửi một lần. Chuẩn bị sẵn CCCD; giấy tờ đất có thể bổ sung sau." />
      <div className="flex flex-col gap-4">
        {checked && count > 0 && <Notice tone="danger" title={`Còn ${count} thông tin cần sửa`}>Xem các ô có dòng chữ đỏ bên dưới.</Notice>}
        <FormSection title="Danh tính người bán" description="Điều phối viên đối chiếu các ô này với ảnh CCCD.">
          <FormField label="Họ và tên" error={error("name")} className="sm:col-span-2">
            {(control) => <Input {...control} autoComplete="name" value={form.name} onChange={(event) => set("name")(event.target.value)} />}
          </FormField>
          <FormField label="Số CCCD" error={error("idNumber")}>
            {(control) => <Input {...control} inputMode="numeric" maxLength={12} value={form.idNumber} onChange={(event) => set("idNumber")(event.target.value)} />}
          </FormField>
          <FormField label="Số điện thoại" error={error("phone")}>
            {(control) => <Input {...control} type="tel" autoComplete="tel" value={form.phone} onChange={(event) => set("phone")(event.target.value)} />}
          </FormField>
          <FileUpload label="CCCD mặt trước" file={front} onChange={setFront} error={error("front")} />
          <FileUpload label="CCCD mặt sau" file={back} onChange={setBack} error={error("back")} />
        </FormSection>
        <FormSection title="Vườn trồng" description="Dùng để đối chiếu nguồn gốc hàng.">
          <FormField label="Tỉnh" error={error("province")}>
            {(control) => <Combobox {...control} options={PROVINCES} value={form.province} onChange={set("province")} placeholder="Chọn tỉnh" />}
          </FormField>
          <FormField label="Diện tích" error={error("area")}>
            {(control) => <NumberInput {...control} unit="m²" value={area} onChange={setArea} />}
          </FormField>
          <FormField label="Cây trồng chính" error={error("crop")} className="sm:col-span-2">
            {(control) => <Combobox {...control} options={PRODUCTS} value={form.crop} onChange={set("crop")} placeholder="Chọn cây trồng" />}
          </FormField>
          <div className="sm:col-span-2">
            <FileUpload label="Giấy tờ vườn" optional hint="Giấy tờ đất, hợp đồng thuê, hoặc xác nhận của HTX hay UBND xã. Có giấy này, hàng của bạn được gắn nhãn “Đã đối chiếu nguồn gốc”." file={land} onChange={setLand} />
          </div>
        </FormSection>
        <div>
          <Label className="items-start font-normal">
            <Checkbox checked={agree} aria-invalid={!!error("agree")} onCheckedChange={(value) => setAgree(value === true)} className="mt-0.5" />
            <span className="leading-normal">Tôi đồng ý để điều phối viên Farmora xem ảnh giấy tờ nhằm xác minh hồ sơ. Người mua không xem được các ảnh này.</span>
          </Label>
          {error("agree") && <p role="alert" className="mt-2 text-sm text-destructive">{error("agree")}</p>}
        </div>
        <Button type="submit" className="sm:self-end">
          Gửi hồ sơ
        </Button>
      </div>
    </form>
  )
}
