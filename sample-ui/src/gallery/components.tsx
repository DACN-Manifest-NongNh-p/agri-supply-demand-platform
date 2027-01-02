import { useState } from "react"
import { Copy, Info, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react"
import type { DateRange } from "react-day-picker"
import { toast } from "sonner"
import { formatKg, formatMoney, formatPrice } from "@/lib/format"
import { STATUS } from "@/lib/status"
import { LOTS, ORDER_STEPS, PRODUCTS, TODAY, type Lot } from "@/sample/data"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Spinner } from "@/components/ui/spinner"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import photo from "@/assets/hero-harvest.jpg"
import { Notifications, UserMenu } from "@/components/farmora/app-shell"
import { Logo } from "@/components/farmora/logo"
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table"
import { UnitSwitch } from "@/components/farmora/unit-switch"
import { toKg, toPrice, unitOf, unitsFor, type Measure } from "@/lib/units"
import { DatePicker, DateRangePicker } from "@/components/farmora/date-picker"
import { ConfirmDialog, ReasonDialog } from "@/components/farmora/dialogs"
import { BarList, DetailList, EmptyState, ListSkeleton, LoadError, Notice, QuantityMeter, SectionCard } from "@/components/farmora/display"
import { FileUpload } from "@/components/farmora/file-upload"
import { FilterBar, nextDays, optionsOf, useFilters, type Filter } from "@/components/farmora/filter-bar"
import { ProductDialog } from "@/components/farmora/product-dialog"
import { RecordSheet } from "@/components/farmora/record-sheet"
import { Block } from "@/components/farmora/business"
import { Combobox, FormField, NumberInput, UnitInput } from "@/components/farmora/form"
import { ChatDock, MessagesButton, MessengerProvider } from "@/components/farmora/messenger"
import { MessageThread } from "@/components/farmora/message-thread"
import { PageHeader } from "@/components/farmora/page-header"
import { Pager } from "@/components/farmora/pager"
import { Countdown, History, Steps } from "@/components/farmora/progress-steps"
import { StatusBadge, StatusIcon, ToneBadge } from "@/components/farmora/status-badge"
import { IdentityIcon, OriginIcon } from "@/components/farmora/trust-labels"
import { Demo, Intro, Rules } from "./layout"

export function Buttons() {
  const [saving, setSaving] = useState(false)
  const save = () => {
    setSaving(true)
    setTimeout(() => {
      setSaving(false)
      toast.success("Đã lưu")
    }, 1500)
  }
  return (
    <>
      <Intro title="Nút">Độ đậm của nút cho biết mức quan trọng. Mỗi màn hình chỉ có một nút chính, nền xanh đậm.</Intro>
      <Demo title="Mức quan trọng" code={`<Button>Đăng bán</Button>\n<Button variant="outline">Lưu bản nháp</Button>\n<Button variant="ghost">Bỏ qua</Button>\n<Button variant="destructive">Hủy đơn</Button>`}>
        <div className="flex flex-wrap gap-3"><Button>Đăng bán</Button><Button variant="outline">Lưu bản nháp</Button><Button variant="secondary">Thêm ảnh</Button><Button variant="ghost">Bỏ qua</Button><Button variant="link">Xem quy định</Button><Button variant="destructive">Hủy đơn</Button></div>
      </Demo>
      <Demo title="Kích thước" use="36px là mặc định, 30px dùng trong bảng. Trên điện thoại tự tăng thành 44px và 40px để dễ bấm."><div className="flex flex-wrap items-center gap-3"><Button>Đặt mua</Button><Button size="sm" variant="outline">Xem</Button></div></Demo>
      <Demo title="Trạng thái" use="Khi đang gửi, nút khóa lại để không gửi hai lần." code={`<Button disabled={saving}>{saving ? <Spinner /> : null} Lưu thay đổi</Button>`}><div className="flex flex-wrap gap-3"><Button onClick={save} disabled={saving}>{saving && <Spinner aria-label="Đang lưu" />} {saving ? "Đang lưu" : "Lưu thay đổi"}</Button><Button disabled>Chưa đủ thông tin</Button></div></Demo>
      <Demo title="Có biểu tượng"><div className="flex flex-wrap gap-3"><Button><Plus /> Đăng nguồn hàng</Button><Button variant="outline"><Pencil /> Sửa</Button><Tooltip><TooltipTrigger asChild><Button variant="outline" size="icon" aria-label="Sao chép mã đơn" onClick={() => toast.success("Đã sao chép")}><Copy /></Button></TooltipTrigger><TooltipContent>Sao chép mã đơn</TooltipContent></Tooltip></div></Demo>
      <Rules yes={["Nút hủy hoặc quay lại đứng trước, nút chính đứng sau.", "Trên điện thoại, nút chính trải hết chiều ngang."]} no={["Đặt hai nút chính cạnh nhau.", "Tự viết thẻ button kèm CSS riêng."]} />
    </>
  )
}

const CRATE = unitsFor({ name: "Thùng", kg: 10 })

/** Hai ô nhập cùng một mặt hàng đóng thùng 10 kg, và con số hệ thống lưu lại. */
function UnitDemo() {
  const [amount, setAmount] = useState<Measure>({ amount: 200, unit: "pack" })
  const [asking, setAsking] = useState<Measure>({ amount: 370000, unit: "pack" })
  const [kg, price] = [toKg(amount, CRATE), toPrice(asking, CRATE)]
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField label="Số lượng">{(control) => <UnitInput {...control} kind="weight" units={CRATE} value={amount} onChange={setAmount} />}</FormField>
        <FormField label="Giá chào">{(control) => <UnitInput {...control} kind="price" units={CRATE} value={asking} onChange={setAsking} />}</FormField>
      </div>
      <DetailList columns={4} items={[["Lưu khối lượng", kg ? formatKg(kg) : "Chưa nhập"], ["Lưu giá", price ? formatPrice(price) : "Chưa nhập"], ["Thành tiền", kg && price ? formatMoney(Math.round(kg * price)) : "Chưa có"]]} />
    </div>
  )
}

export function Inputs() {
  const [kg, setKg] = useState<number | null>(2000)
  const [product, setProduct] = useState("")
  const [province, setProvince] = useState("")
  const [day, setDay] = useState<Date>()
  const [range, setRange] = useState<DateRange>()
  const [file, setFile] = useState<File | null>(null)
  const [phone, setPhone] = useState("09123")
  return (
    <>
      <Intro title="Ô nhập và form">Mỗi ô có nhãn nằm trên, gợi ý hoặc lỗi nằm dưới. Mặc định mọi ô là bắt buộc; ô nào không cần thì ghi rõ.</Intro>
      <Demo title="Ô chữ" code={`<FormField label="Số điện thoại" error={error}>\n  {(control) => <Input {...control} type="tel" value={phone} onChange={…} />}\n</FormField>`}>
        <div className="grid gap-5 sm:grid-cols-2">
          <FormField label="Họ và tên" hint="Ghi đúng như trên CCCD.">{(control) => <Input {...control} />}</FormField>
          <FormField label="Số điện thoại" error={/^0\d{9}$/.test(phone) ? undefined : "Số điện thoại gồm 10 số, bắt đầu bằng 0."}>{(control) => <Input {...control} type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />}</FormField>
          <FormField label="Mã số thuế">{(control) => <Input {...control} disabled value="0000000000" />}</FormField>
          <FormField label="Ghi chú" optional>{(control) => <Textarea {...control} rows={2} />}</FormField>
        </div>
      </Demo>
      <Demo title="Số có một đơn vị cố định" use="Dùng khi chỉ có một cách đo, ví dụ diện tích vườn. Tự thêm dấu chấm hàng nghìn khi gõ." code={`<NumberInput unit="kg" value={kg} onChange={setKg} />`}><div className="max-w-xs"><FormField label="Khối lượng">{(control) => <NumberInput {...control} unit="kg" value={kg} onChange={setKg} />}</FormField></div></Demo>
      <Demo title="Số có nhiều đơn vị" use="Khối lượng và giá nhập được theo kg, tạ, tấn hoặc quy cách đóng gói của chính mặt hàng đó. Đổi đơn vị thì con số tự quy đổi, giá trị thật giữ nguyên." code={`const units = unitsFor({ name: "Thùng", kg: 10 })\n<UnitInput kind="weight" units={units} value={amount} onChange={setAmount} />\n<UnitInput kind="price" units={units} value={asking} onChange={setAsking} />\ntoKg(amount, units)     // 2000\ntoPrice(asking, units)  // 37000`}><UnitDemo /></Demo>
      <Demo title="Chọn một" use="2 đến 4 lựa chọn: hiện hết. 5 đến 7: danh sách thả xuống. Nhiều hơn: danh sách có tìm kiếm.">
        <div className="grid gap-6 sm:grid-cols-2">
          <fieldset><legend className="mb-3 font-medium">Bạn muốn</legend><RadioGroup defaultValue="sell"><Label className="py-1 font-normal"><RadioGroupItem value="sell" /> Bán nông sản</Label><Label className="py-1 font-normal"><RadioGroupItem value="buy" /> Mua nông sản</Label></RadioGroup></fieldset>
          <FormField label="Đóng gói">{(control) => (<Select value={province} onValueChange={setProvince}><SelectTrigger {...control} className="w-full"><SelectValue placeholder="Chọn cách đóng gói" /></SelectTrigger><SelectContent>{["Thùng 5 kg", "Thùng 10 kg", "Sọt 20 kg", "Không đóng gói", "Theo yêu cầu"].map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select>)}</FormField>
          <FormField label="Nông sản" hint="Gõ không dấu vẫn tìm được.">{(control) => <Combobox {...control} options={PRODUCTS} value={product} onChange={setProduct} placeholder="Chọn nông sản" />}</FormField>
        </div>
      </Demo>
      <Demo title="Bật, tắt, chọn nhiều"><div className="flex flex-col gap-4"><Label className="font-normal"><Checkbox defaultChecked /> Nhận báo giá thấp hơn khối lượng yêu cầu</Label><Label className="font-normal"><Switch defaultChecked /> Báo cho tôi khi có yêu cầu mua mới</Label></div></Demo>
      <Demo title="Ngày"><div className="grid gap-5 sm:grid-cols-2"><FormField label="Ngày giao">{(control) => <DatePicker {...control} value={day} onChange={setDay} disabled={{ before: new Date() }} />}</FormField><FormField label="Khoảng ngày giao">{(control) => <DateRangePicker {...control} value={range} onChange={setRange} disabled={{ before: new Date() }} />}</FormField></div></Demo>
      <Demo title="Tải ảnh giấy tờ" use="Mỗi loại giấy tờ một ô, xem trước được, đổi hoặc xóa được. File chỉ nằm trên trình duyệt trong bộ mẫu này." code={`<FileUpload label="CCCD mặt trước" file={file} onChange={setFile} error={error} />`}><div className="grid gap-6 sm:grid-cols-2"><FileUpload label="CCCD mặt trước" file={file} onChange={setFile} /><FileUpload label="Giấy đăng ký kinh doanh" file={null} onChange={() => {}} error="Thêm ảnh giấy đăng ký." /></div></Demo>
      <Rules yes={["Báo lỗi sau khi người dùng bấm gửi, đưa con trỏ tới ô lỗi đầu tiên.", "Dùng bàn phím số cho ô số trên điện thoại."]} no={["Dùng chữ mờ trong ô thay cho nhãn.", "Bắt gõ lại thông tin đã có trên ảnh giấy tờ."]} />
    </>
  )
}

export function Navigation() {
  const [page, setPage] = useState(2)
  const [compact, setCompact] = useState(false)
  return (
    <>
      <Intro title="Điều hướng">Bốn vai trò dùng chung một khung: menu trên ở máy tính, menu dưới ở điện thoại, tối đa bốn mục.</Intro>
      <Demo title="Thanh menu và logo" use="Kính xanh đậm, trên ảnh mở đầu thì tan liền vào ảnh. Lăn chuột xuống một nấc là logo thu về chữ F, lăn lên một nấc thì mở ra đủ chữ. Các tab nằm giữa và đứng yên." code={`const { bar, compact, merged } = useMenuBar(pathname)\n\n<header ref={bar} data-merged={merged || undefined} className="band glass sticky top-0 z-40">\n  <Logo compact={compact} />\n</header>`}>
        <div className="relative h-44 overflow-hidden rounded-lg">
          <img src={photo} alt="" className="absolute inset-0 size-full object-cover" />
          <div className="band glass relative flex h-14 items-center gap-6 px-4">
            <Logo compact={compact} />
            <span className="rounded-full bg-accent px-3.5 py-1.5 font-semibold">Tổng quan</span>
            <span className="font-medium text-muted-foreground max-sm:hidden">Nguồn hàng</span>
          </div>
        </div>
        <Button variant="outline" className="mt-3" onClick={() => setCompact(!compact)}>{compact ? "Mở ra đủ chữ" : "Thu về chữ F"}</Button>
      </Demo>
      <Demo title="Đầu trang" use="Có ở mọi trang bên trong hệ thống." code={`<PageHeader title="Nguồn hàng" accent="hàng" badge={…} actions={<Button>…</Button>} crumbs={[…]} />`}><div className="-mt-6 -mb-5"><PageHeader title="Xoài Cát Hòa Lộc" accent="Cát Hòa Lộc" badge={<StatusIcon group="lot" code="PUBLISHED" />} description="Mã SL-0331, đăng ngày 26/12/2026" crumbs={[{ label: "Nguồn hàng", to: "/mau/supplier/lots" }]} actions={<Button variant="outline">Sửa</Button>} /></div></Demo>
      <Demo title="Tab" use="Chuyển giữa các phần của cùng một đối tượng, tối đa 5 tab." code={`<Tabs defaultValue="offers">\n  <TabsList variant="line">\n    <TabsTrigger value="offers">Báo giá (3)</TabsTrigger>\n  </TabsList>\n  <TabsContent value="offers">…</TabsContent>\n</Tabs>`}><Tabs defaultValue="a"><TabsList variant="line"><TabsTrigger value="a">Báo giá (3)</TabsTrigger><TabsTrigger value="b">Yêu cầu</TabsTrigger><TabsTrigger value="c">Lịch sử</TabsTrigger></TabsList>{[["a", "Ba người bán đã gửi báo giá."], ["b", "Cần 2.000 kg xoài Cát Hòa Lộc."], ["c", "Yêu cầu được đăng ngày 26/12/2026."]].map(([value, text]) => <TabsContent key={value} value={value} className="pt-4 text-base">{text}</TabsContent>)}</Tabs></Demo>
      <Demo title="Đổi cách xem" use="Hai hoặc ba kiểu xem của cùng một dữ liệu."><Tabs defaultValue="a"><TabsList><TabsTrigger value="a">Đang bán</TabsTrigger><TabsTrigger value="b">Bản nháp</TabsTrigger></TabsList><TabsContent value="a" className="pt-3 text-base">3 nguồn hàng đang bán.</TabsContent><TabsContent value="b" className="pt-3 text-base">1 bản nháp.</TabsContent></Tabs></Demo>
      <Demo title="Phân trang" code={`<Pager page={page} pages={8} onChange={setPage} />`}><Pager page={page} pages={8} onChange={setPage} /></Demo>
      <Demo title="Thông báo và tài khoản" use="Nằm bên phải thanh trên cùng ở mọi khu vực."><div className="band flex w-fit items-center gap-2 rounded-lg p-2"><Notifications /><UserMenu name="Trần Minh Anh" org="Siêu thị GreenBasket" initials="MA" area="buyer" /></div></Demo>
    </>
  )
}

const COLUMNS: Column<Lot>[] = [
  { key: "name", header: "Nguồn hàng", mobile: "title", sort: (lot) => lot.product, cell: (lot) => <CellPair main={lot.product} sub={`${lot.code}, ${lot.grade}`} /> },
  { key: "status", header: "Trạng thái", mobile: "corner", cell: (lot) => <StatusIcon group="lot" code={lot.status} /> },
  { key: "price", header: "Đơn giá", measure: { kind: "price", value: (lot) => lot.price, declared: unitOf } },
  { key: "left", header: "Còn lại", measure: { kind: "weight", value: (lot) => lot.total - lot.sold, sum: true } },
]
const FILTERS: Filter<Lot>[] = [
  { key: "status", label: "Trạng thái", group: "Tình trạng bán", options: (["PUBLISHED", "PARTIAL", "DRAFT"] as const).map((code) => ({ value: code, label: STATUS.lot[code].label, test: (lot: Lot) => lot.status === code })) },
  { key: "province", label: "Tỉnh", group: "Tình trạng bán", options: optionsOf(LOTS, (lot) => lot.province) },
  { key: "ends", label: "Ngày giao cuối", group: "Tình trạng bán", date: (lot) => [lot.to, lot.to], options: [nextDays(TODAY, 7, "Trong 7 ngày tới")] },
  { key: "product", label: "Nông sản", group: "Hàng hóa", options: optionsOf(LOTS, (lot) => lot.product) },
  { key: "grade", label: "Phẩm cấp", group: "Hàng hóa", options: optionsOf(LOTS, (lot) => lot.grade) },
]

export function DataDisplay() {
  const { rows, bar } = useFilters(LOTS, (lot) => `${lot.product} ${lot.code}`, FILTERS)
  return (
    <>
      <Intro title="Bảng và bộ lọc">Bảng là cách trình bày chính của Farmora, vì người dùng cần so sánh giá, khối lượng và ngày giao trước khi quyết định.</Intro>
      <Demo title="Bộ lọc" plain use="Tối đa 3 tiêu chí thì bày hết trên trang. Từ 4 tiêu chí, trang giữ 2 tiêu chí đầu, nút bộ lọc mở hộp thoại có đủ tiêu chí xếp theo nhóm. Trên điện thoại luôn dùng hộp thoại. Lựa chọn trong hộp thoại chỉ áp dụng khi bấm Lọc. Tiêu chí theo ngày có khoảng chọn nhanh và lịch." code={`const { rows, bar } = useFilters(lots, (lot) => lot.product, [\n  { key: "status", label: "Trạng thái", group: "Tình trạng bán", options: [{ value: "DRAFT", label: "Bản nháp", test: (lot) => lot.status === "DRAFT" }] },\n  { key: "province", label: "Tỉnh", group: "Tình trạng bán", options: optionsOf(lots, (lot) => lot.province) },\n  { key: "ends", label: "Ngày giao cuối", group: "Tình trạng bán", date: (lot) => [lot.to, lot.to], options: [nextDays(today, 7, "Trong 7 ngày tới")] },\n])\n<FilterBar {...bar} placeholder="Tên hoặc mã" noun="nguồn hàng" />`}>
        <FilterBar {...bar} placeholder="Tên hoặc mã nguồn hàng" noun="nguồn hàng" tools={<UnitSwitch />} />
        {rows.length ? <DataTable caption="Nguồn hàng" columns={COLUMNS} rows={rows} rowKey={(lot) => lot.code} pageSize={5} /> : <EmptyState title="Không có nguồn hàng phù hợp" description="Bỏ bớt bộ lọc." action={<Button variant="outline" onClick={bar.onClear}>Xóa lọc</Button>} />}
      </Demo>
      <Demo title="Quy tắc của bảng" code={`{ key: "price", header: "Đơn giá", measure: { kind: "price", value: (lot) => lot.price, declared: unitOf } }\n{ key: "left", header: "Còn lại", measure: { kind: "weight", value: left, sum: true } }`}>
        <ul className="flex list-disc flex-col gap-1.5 pl-5"><li>Một khung viền mảnh, nền trắng, các dòng ngăn nhau bằng đường kẻ. Không tô màu xen kẽ, không tách dòng thành khối.</li><li>Chữ căn trái, số căn phải với chữ số đều nhau. Tiêu đề căn theo đúng cột của nó.</li><li>Đơn vị ghi ở tiêu đề cột. Mọi dòng quy về cùng một đơn vị để so sánh được.</li><li>Người đăng khai đơn vị khác thì cách ghi gốc nằm ở dòng nhỏ bên dưới.</li><li>Cột đầu có hai dòng: tên hàng và mã để tra cứu.</li><li>Cột cộng được thì có dòng tổng, tính trên mọi dòng sau khi lọc, kể cả dòng ở trang khác.</li><li>Quá 10 dòng thì chia trang.</li><li>Cột cuối là thao tác, mỗi dòng một nút.</li><li>Dưới 768px, mỗi dòng thành một mục gồm nhãn, đơn vị và giá trị. Từ 768 đến 1280px, cột thao tác ghim bên phải.</li></ul>
      </Demo>
      <Demo title="Thông tin chi tiết" use="Nhãn ở trên, giá trị ở dưới. Xếp 1, 2 hoặc 4 cột."><DetailList columns={4} items={[["Phẩm cấp", "Loại 1"], ["Đơn giá", formatPrice(37000)], ["Khối lượng", formatKg(1000)], ["Nơi giao", "Đồng Tháp"]]} /></Demo>
      <Demo title="Khối lượng đã đặt"><div className="max-w-sm"><QuantityMeter sold={1000} total={3500} /></div></Demo>
      <Demo title="So sánh nhanh" use="Vài con số cùng đơn vị. Biểu đồ theo thời gian vẫn dùng ECharts, với màu lấy từ bộ chuẩn."><div className="max-w-sm"><BarList format={formatKg} items={[{ label: "Xoài", value: 4200 }, { label: "Thanh long", value: 2600 }, { label: "Bưởi", value: 1800 }]} /></div></Demo>
      <Demo title="Câu hỏi mở rộng"><Accordion type="single" collapsible><AccordionItem value="1"><AccordionTrigger>Farmora có giữ tiền của tôi không?</AccordionTrigger><AccordionContent>Không. Hai bên chuyển khoản trực tiếp, hệ thống chỉ ghi nhận.</AccordionContent></AccordionItem><AccordionItem value="2"><AccordionTrigger>Ai xem được ảnh CCCD?</AccordionTrigger><AccordionContent>Chỉ điều phối viên duyệt hồ sơ.</AccordionContent></AccordionItem></Accordion></Demo>
    </>
  )
}

const GROUP_NAME = { verification: "Hồ sơ xác minh", lot: "Nguồn hàng", demand: "Yêu cầu mua", order: "Đơn hàng" }

export function Statuses() {
  return (
    <>
      <Intro title="Trạng thái và nhãn">Nhãn, màu và biểu tượng của mọi trạng thái nằm trong một từ điển. Trang chỉ truyền mã, không tự chọn màu.</Intro>
      {Object.entries(STATUS).map(([group, items]) => (<Demo key={group} title={GROUP_NAME[group as keyof typeof GROUP_NAME]} code={`<${group === "lot" ? "StatusIcon" : "StatusBadge"} group="${group}" code="${Object.keys(items)[0]}" />`}><ul className="flex flex-col gap-3">{Object.entries(items).map(([code, item]) => (<li key={code} className="grid items-center gap-1 sm:grid-cols-[14rem_1fr]">{group === "lot" ? <span className="flex items-center gap-2"><StatusIcon group="lot" code={code} />{item.label}</span> : <StatusBadge group={group as keyof typeof STATUS} code={code} />}<span className="text-muted-foreground">{item.meaning}</span></li>))}</ul></Demo>))}
      <Demo title="Nhãn tin cậy" use="Chỉ hiện biểu tượng, đặt ngay cạnh tên người bán hoặc tên vườn. Rê chuột hoặc chạm để xem giải thích."><ul className="flex flex-col gap-3"><li className="flex items-center gap-2">HTX Xoài Thuận Nam <IdentityIcon /></li><li className="flex items-center gap-2">Vườn tại Đồng Tháp <OriginIcon origin /></li><li className="flex items-center gap-2">Vườn tại Bình Thuận <OriginIcon origin={false} /></li></ul></Demo>
      <Demo title="Hạn chót"><div className="flex flex-wrap gap-3"><Countdown until={Date.now() + 26 * 3_600_000} /><Countdown until={Date.now() + 2 * 3_600_000} /><Countdown until={0} /></div></Demo>
    </>
  )
}

export function Progress() {
  return (
    <>
      <Intro title="Tiến độ và lịch sử">Người dùng luôn biết đang ở đâu, tới lượt ai và điều gì đã xảy ra.</Intro>
      <Demo title="Các mốc của đơn hàng" code={`<Steps label="Tiến độ đơn hàng" current={2} steps={[{ label: "Đã chốt" }, …]} />`}><Steps label="Tiến độ đơn hàng" current={2} steps={ORDER_STEPS.map((label, index) => ({ label, note: ["26/12", "27/12"][index] }))} /></Demo>
      <Demo title="Lịch sử thao tác" use="Mới nhất ở trên, ghi rõ ai làm."><History items={[{ at: "2026-12-28T09:10:00", who: "GreenBasket", what: "xác nhận đã nhận 1.000 kg" }, { at: "2026-12-27T17:40:00", who: "HTX Xoài Thuận Nam", what: "bắt đầu giao hàng", note: "Dự kiến tới sáng 28/12" }, { at: "2026-12-26T14:05:00", who: "Hai bên", what: "đã chốt đơn" }]} /></Demo>
    </>
  )
}

export function Feedback() {
  const [state, setState] = useState("empty")
  return (
    <>
      <Intro title="Phản hồi">Vấn đề còn tồn tại thì hiện trong trang. Việc vừa làm xong thì hiện thông báo nhanh rồi tự ẩn.</Intro>
      <Demo title="Thông báo trong trang" code={`<Notice tone="warning" title="Cần bổ sung ảnh CCCD mặt sau" action={<Button>Sửa hồ sơ</Button>} />`}><div className="flex flex-col gap-3"><Notice tone="warning" title="Cần bổ sung ảnh CCCD mặt sau" action={<Button size="sm">Sửa hồ sơ</Button>}>Ảnh hiện tại bị mờ, chưa đọc được số.</Notice><Notice tone="info" title="Hồ sơ đang được kiểm tra">Bạn vẫn xem được chợ trong lúc chờ.</Notice><Notice tone="success" title="Hồ sơ đã được duyệt">Bạn có thể đăng bán ngay.</Notice><Notice tone="danger" title="Chưa gửi được hồ sơ">Mất kết nối mạng. Thông tin đã nhập vẫn còn, hãy thử lại.</Notice></div></Demo>
      <Demo title="Thông báo nhanh" use="Hiện ở góc dưới bên phải. Xanh lá: đã xong. Vàng: đã dừng, khóa, hủy hoặc trả lại. Đỏ: thao tác bị lỗi. Xanh dương: thông tin." code={`toast.success("Đã đăng nguồn hàng", { description: "Người mua nhìn thấy hàng của bạn từ bây giờ." })`}><div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => toast.success("Đã đăng nguồn hàng", { description: "Người mua nhìn thấy hàng của bạn từ bây giờ." })}>Thành công</Button><Button variant="outline" onClick={() => toast.error("Chưa lưu được", { description: "Hãy kiểm tra mạng rồi thử lại." })}>Lỗi</Button><Button variant="outline" onClick={() => toast.warning("Đã tạm ngừng bán", { description: "Người mua không còn thấy nguồn hàng này." })}>Đã dừng</Button><Button variant="outline" onClick={() => toast.info("Có yêu cầu mua mới phù hợp", { description: "YC-0218: 2.000 kg Xoài Cát Hòa Lộc." })}>Thông tin</Button><Button variant="outline" onClick={() => toast.warning("Đã xóa bản nháp", { action: { label: "Hoàn tác", onClick: () => toast.success("Đã khôi phục bản nháp") } })}>Có hoàn tác</Button></div></Demo>
      <Demo title="Trống, đang tải, lỗi" use="Trang nào có dữ liệu cũng phải đủ ba trạng thái này." plain><Tabs value={state} onValueChange={setState}><TabsList><TabsTrigger value="empty">Trống</TabsTrigger><TabsTrigger value="loading">Đang tải</TabsTrigger><TabsTrigger value="error">Lỗi</TabsTrigger></TabsList><TabsContent value="empty" className="pt-3"><EmptyState title="Bạn chưa có nguồn hàng" description="Đăng nguồn hàng đầu tiên để người mua tìm thấy bạn." action={<Button><Plus /> Đăng nguồn hàng</Button>} /></TabsContent><TabsContent value="loading" className="pt-3"><ListSkeleton /></TabsContent><TabsContent value="error" className="pt-3"><LoadError onRetry={() => setState("loading")} /></TabsContent></Tabs></Demo>
    </>
  )
}

export function Overlays() {
  return (
    <>
      <Intro title="Hộp thoại, ngăn và menu">Chỉ mở hộp thoại khi cần người dùng quyết định. Nội dung dài thì dùng một trang riêng.</Intro>
      <Demo title="Xác nhận trước khi cam kết" use="Luôn cho thấy con số sẽ cam kết." code={`<ConfirmDialog\n  trigger={<Button>Đặt mua</Button>}\n  title="Gửi đơn đặt mua?"\n  confirmLabel="Gửi đơn"\n  facts={[["Tổng tiền", formatMoney(18500000)]]}\n  onConfirm={send}\n/>`}><ConfirmDialog trigger={<Button>Đặt mua</Button>} title="Gửi đơn đặt mua?" description="Người bán cần xác nhận thì đơn mới được chốt." confirmLabel="Gửi đơn" facts={[["Khối lượng", formatKg(500)], ["Đơn giá", formatPrice(37000)], ["Tổng tiền", formatMoney(18500000)]]} onConfirm={() => toast.success("Đã gửi đơn đặt mua")} /></Demo>
      <Demo title="Yêu cầu lý do" use="Dùng cho hủy, từ chối, báo sự cố. Nói rõ ai sẽ đọc lý do."><ReasonDialog trigger={<Button variant="destructive">Hủy đơn</Button>} title="Hủy đơn DH-1042?" description="Đơn đã hủy không mở lại được." confirmLabel="Hủy đơn" danger reader="Người bán" onConfirm={() => toast.warning("Đã hủy đơn")} /></Demo>
      <Demo title="Hộp thoại sản phẩm" use="Cao vừa đủ nội dung: ảnh kéo qua lại được, điều kiện chào bán, phần đặt mua và người bán. Trạng thái và nhãn chỉ hiện biểu tượng, đặt cạnh đúng thứ nó nói tới." code={`<ProductDialog lot={lot} today={today} trigger={<Button>Xem hàng</Button>} order={<OrderPanel lot={lot} />} />`}><ProductDialog lot={LOTS[0]} today={TODAY} trigger={<Button variant="outline">Xem hàng</Button>} order={<div className="flex flex-col gap-4"><p className="font-heading text-3xl font-bold">{formatPrice(LOTS[0].price)}</p><QuantityMeter sold={LOTS[0].sold} total={LOTS[0].total} /><Button onClick={() => toast.success("Đã gửi đơn đặt mua")}>Đặt mua</Button></div>} /></Demo>
      <Demo title="Ngăn hồ sơ" use="Xử lý một dòng mà không rời danh sách, ví dụ gửi báo giá. Thứ tự cố định: tên và trạng thái, từng phần nội dung, nút ở chân ngăn." code={`<RecordSheet trigger={<Button>Xem yêu cầu</Button>} title="Yêu cầu YC-0218" description="Siêu thị GreenBasket" badge={…} footer={<Button>Gửi báo giá</Button>}>\n  <Block title="Điều kiện mua">…</Block>\n</RecordSheet>`}><RecordSheet trigger={<Button variant="outline">Xem yêu cầu</Button>} title="Yêu cầu YC-0218" description="Siêu thị GreenBasket, Xoài Cát Hòa Lộc" badge={<StatusBadge group="demand" code="OPEN" />} footer={<Button>Gửi báo giá</Button>}><Block title="Điều kiện mua"><DetailList items={[["Khối lượng", formatKg(2000)], ["Giá tối đa", formatPrice(39000)], ["Giao trước", "08/01/2027"], ["Nơi giao", "Quận 7, TP. Hồ Chí Minh"]]} /></Block></RecordSheet></Demo>
      <Demo title="Menu, chú thích"><div className="flex flex-wrap gap-3"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline"><MoreHorizontal /> Thao tác</Button></DropdownMenuTrigger><DropdownMenuContent align="start" className="w-48"><DropdownMenuItem><Pencil /> Sửa</DropdownMenuItem><DropdownMenuItem><Copy /> Nhân bản</DropdownMenuItem><DropdownMenuSeparator /><DropdownMenuItem variant="destructive"><Trash2 /> Xóa</DropdownMenuItem></DropdownMenuContent></DropdownMenu><Popover><PopoverTrigger asChild><Button variant="ghost"><Info /> Loại 1 là gì?</Button></PopoverTrigger><PopoverContent className="text-base">Trái đều, vỏ đẹp, không dập. Phù hợp siêu thị và cửa hàng.</PopoverContent></Popover></div></Demo>
    </>
  )
}

export function Messaging() {
  return (
    <>
      <Intro title="Trao đổi">Một khung chung cho tin nhắn giữa hai bên và trợ lý AI. Trao đổi về đơn hàng nằm ngay trong trang đơn hàng.</Intro>
      <Demo title="Cửa sổ trò chuyện" use="Nút nằm trên thanh menu. Chọn một tin thì cửa sổ nhỏ mở ở góc dưới bên phải, thu nhỏ hoặc mở nhiều cửa sổ cùng lúc được. Mỗi cuộc trò chuyện gắn với một đơn, yêu cầu hoặc hồ sơ. Nút trợ lý AI luôn ở góc dưới; cửa sổ trợ lý và cửa sổ tin nhắn xếp cạnh nhau." code={`<MessengerProvider area="buyer">\n  <MessagesButton />\n  <ChatDock />\n</MessengerProvider>`}><MessengerProvider area="buyer"><div className="band flex w-fit rounded-lg p-2"><MessagesButton /></div><ChatDock /></MessengerProvider></Demo>
      <Demo title="Tin nhắn giữa hai bên" plain><SectionCard title="HTX Xoài Thuận Nam"><div className="-mx-4 -mb-4 border-t"><MessageThread label="Tin nhắn với HTX Xoài Thuận Nam" placeholder="Nhập tin nhắn" initial={[{ id: "1", mine: false, text: "Chào chị, xoài sẵn sàng giao từ ngày 4/1.", time: "09:12" }, { id: "2", mine: true, text: "Bên tôi cần 1.000 kg, đóng thùng 10 kg.", time: "09:15" }]} /></div></SectionCard></Demo>
      <Demo title="Trợ lý AI" plain use="Nói rõ đây là trợ lý tự động."><SectionCard title="Trợ lý Farmora" action={<ToneBadge tone="info">Trả lời tự động</ToneBadge>}><div className="-mx-4 -mb-4 border-t"><MessageThread label="Trao đổi với trợ lý" placeholder="Hỏi về cách mua bán trên Farmora" initial={[{ id: "1", mine: true, text: "Tôi cần giấy tờ gì để bán hàng?", time: "10:02" }, { id: "2", mine: false, text: "Bạn cần ảnh CCCD hai mặt. Giấy tờ vườn có thể bổ sung sau để có nhãn đã đối chiếu nguồn gốc.", time: "10:02" }]} /></div></SectionCard></Demo>
    </>
  )
}
