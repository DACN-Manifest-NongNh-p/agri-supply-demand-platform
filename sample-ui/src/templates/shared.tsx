import { useState } from "react"
import { Link } from "react-router-dom"
import { Ban, Check, Eye, EyeOff, MoreHorizontal, RotateCcw } from "lucide-react"
import { toast } from "sonner"
import photo from "@/assets/hero-harvest.jpg"
import { formatDate, formatDateTime } from "@/lib/format"
import { ordersOf } from "@/sample/data"
import { Logo } from "@/components/farmora/logo"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { ProcessBar } from "@/components/farmora/business"
import { Hero } from "@/components/farmora/hero"
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table"
import { DetailList, EmptyState, Notice, SectionCard } from "@/components/farmora/display"
import { FilterBar, optionsOf, useFilters, type Filter } from "@/components/farmora/filter-bar"
import { FormField } from "@/components/farmora/form"
import { PageHeader, TwoTone } from "@/components/farmora/page-header"
import { SamplePaper } from "@/components/farmora/sample-paper"
import { StatusBadge, ToneBadge } from "@/components/farmora/status-badge"
import { orderColumns } from "./orders"

type Case = { id: string; name: string; kind: string; place: string; sent: string; waited: number; flag?: string }
const CASES: Case[] = [
  { id: "HS-0412", name: "Lê Minh Tâm", kind: "Người bán", place: "Tiền Giang", sent: "2026-12-27T12:20:00", waited: 26, flag: "Trùng số điện thoại" },
  { id: "HS-0415", name: "HTX Trái cây Cái Bè", kind: "Người bán", place: "Tiền Giang", sent: "2026-12-28T11:15:00", waited: 3 },
  { id: "HS-0416", name: "Công ty Rau quả An Phú", kind: "Người mua", place: "TP. Hồ Chí Minh", sent: "2026-12-28T13:30:00", waited: 1 },
]
const CASE_FILTERS: Filter<Case>[] = [
  { key: "kind", label: "Đối tượng", options: optionsOf(CASES, (row) => row.kind) },
  { key: "late", label: "Thời gian chờ", options: [{ value: "late", label: "Quá 24 giờ", test: (row) => row.waited > 24 }, { value: "ok", label: "Trong hạn", test: (row) => row.waited <= 24 }] },
  { key: "flag", label: "Dấu hiệu", options: [{ value: "yes", label: "Cần kiểm tra thêm", test: (row) => !!row.flag }, { value: "no", label: "Không có", test: (row) => !row.flag }] },
]
const CASE_COLUMNS: Column<Case>[] = [
  { key: "name", header: "Hồ sơ", mobile: "title", sort: (row) => row.name, cell: (row) => <CellPair main={row.name} sub={row.id} /> },
  { key: "kind", header: "Đối tượng", sort: (row) => row.kind, cell: (row) => <CellPair main={row.kind} sub={row.place} /> },
  { key: "sent", header: "Gửi lúc", sort: (row) => row.sent, cell: (row) => formatDateTime(row.sent) },
  { key: "waited", header: "Đã chờ", align: "right", sort: (row) => row.waited, cell: (row) => <CellPair main={`${row.waited} giờ`} sub={row.waited > 24 ? "Quá hạn 24 giờ" : "Trong hạn"} tone={row.waited > 24 ? "danger" : undefined} /> },
  { key: "flag", header: "Dấu hiệu", cell: (row) => (row.flag ? <ToneBadge tone="warning">{row.flag}</ToneBadge> : <span className="text-muted-foreground">Không có</span>) },
  { key: "go", header: "Thao tác", align: "right", mobile: "action", cell: (row) => <Button asChild size="sm" variant="outline"><Link to="/mau/coordinator/review" aria-label={`Duyệt ${row.name}`}>Duyệt</Link></Button> },
]

export function CoordinatorHome() {
  const { rows, bar } = useFilters(CASES, (row) => `${row.name} ${row.id} ${row.place}`, CASE_FILTERS)
  return (
    <>
      <Hero title="3 hồ sơ đang chờ duyệt" accent="đang chờ duyệt" lead="1 hồ sơ đã quá hạn 24 giờ. Người bán chưa được duyệt thì chưa đăng hàng được." actions={<Button asChild><Link to="/mau/coordinator/review">Duyệt hồ sơ chờ lâu nhất</Link></Button>}>
        <ProcessBar queues label="Hàng việc của điều phối viên" stages={[
          { label: "Chờ duyệt", count: `${CASES.length} hồ sơ`, detail: "2 người bán, 1 người mua", todo: "1 hồ sơ quá 24 giờ", to: "/mau/coordinator/review", action: "Duyệt" },
          { label: "Chờ bổ sung", count: "5 hồ sơ", detail: "Đã báo người dùng", to: "/mau/coordinator", action: "Xem danh sách" },
          { label: "Đơn có sự cố", count: "1 đơn", detail: "20.300.000 ₫ đang tạm dừng", todo: "Quá hạn 2 ngày", to: "/mau/coordinator/orders/DH-1038", action: "Xử lý" },
        ]} />
      </Hero>
      <FilterBar {...bar} placeholder="Tên, mã hồ sơ hoặc tỉnh" noun="hồ sơ" />
      {rows.length ? <DataTable caption="Hồ sơ chờ duyệt" columns={CASE_COLUMNS} rows={rows} rowKey={(row) => row.id} /> : <EmptyState title="Không có hồ sơ phù hợp" description="Bỏ bớt bộ lọc để xem các hồ sơ khác." action={<Button variant="outline" onClick={bar.onClear}>Xóa lọc</Button>} />}
      <SectionCard flush className="mt-4" title="Đơn hàng có sự cố" description="Đơn tạm dừng cho tới khi điều phối viên xử lý xong.">
        <DataTable bare caption="Đơn hàng có sự cố" columns={orderColumns("coordinator")} rows={ordersOf().filter((order) => order.disputed)} rowKey={(order) => order.code} />
      </SectionCard>
    </>
  )
}

const QUESTIONS = [
  { key: "real", text: "Người này có thật, ảnh giấy tờ rõ và còn hạn?" },
  { key: "match", text: "Thông tin khai khớp với giấy tờ?" },
  { key: "clean", text: "Không có dấu hiệu trùng hoặc bất thường?" },
]

export function ReviewPage() {
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [note, setNote] = useState("")
  const [error, setError] = useState<string>()
  const [result, setResult] = useState<string>()
  const allYes = QUESTIONS.every((question) => answers[question.key] === "yes")
  const decide = (code: string, message: string) => {
    if (code === "VERIFIED" && !allYes) return setError("Chỉ duyệt được khi cả ba câu trả lời là Có.")
    if (code !== "VERIFIED" && note.trim().length < 5) return setError("Hãy ghi rõ lý do hoặc phần cần bổ sung.")
    setError(undefined)
    setResult(code)
    toast[code === "VERIFIED" ? "success" : "warning"](message, { description: "Người dùng đã nhận thông báo." })
  }
  return (
    <>
      <PageHeader title="Lê Minh Tâm" accent="Minh Tâm" badge={<StatusBadge group="verification" code={result ?? "SUBMITTED"} />} description={`Mã HS-0412, người bán, gửi lúc ${formatDateTime(CASES[0].sent)}`} crumbs={[{ label: "Hồ sơ chờ duyệt", to: "/mau/coordinator" }]} />
      <div className="flex flex-col gap-4">
        <Notice tone="warning" title="Số điện thoại này đã có ở hồ sơ khác">Trùng với hồ sơ “Lê Văn Tâm”, xác minh ngày {formatDate("2026-11-02")}. Đây chỉ là gợi ý, hãy kiểm tra trước khi quyết định.</Notice>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <SectionCard title="Ảnh giấy tờ" description="Chỉ điều phối viên xem được.">
            <div className="flex flex-col gap-4">
              <SamplePaper title="CCCD mặt trước" lines={[["Họ tên", "LÊ MINH TÂM"], ["Số", "0000 0000 0000"], ["Ngày sinh", "01/01/1980"]]} />
              <SamplePaper title="Xác nhận của HTX" lines={[["Người trồng", "Lê Minh Tâm"], ["Diện tích", "8.000 m²"], ["Cây trồng", "Xoài"]]} />
            </div>
          </SectionCard>
          <SectionCard title="Thông tin đã khai" description="Đối chiếu từng dòng với ảnh bên cạnh.">
            <DetailList items={[["Họ và tên", "Lê Minh Tâm"], ["Số CCCD", "0000 0000 0000"], ["Điện thoại", "0900 000 000"], ["Tỉnh", "Tiền Giang"], ["Diện tích vườn", "8.000 m²"], ["Cây trồng chính", "Xoài Cát Hòa Lộc"]]} />
          </SectionCard>
        </div>
        <SectionCard title="Quyết định" description="Trả lời ba câu, rồi chọn một kết quả. Người dùng nhận thông báo ngay.">
          {result ? (
            <Notice tone="neutral" title="Đã ghi nhận quyết định" action={<Button variant="outline" size="sm" onClick={() => { setResult(undefined); setAnswers({}); setNote("") }}><RotateCcw /> Xem lại mẫu</Button>} />
          ) : (
            <div className="flex flex-col gap-4">
              {QUESTIONS.map((question) => (
                <fieldset key={question.key} className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <legend className="float-left font-medium">{question.text}</legend>
                  <RadioGroup value={answers[question.key] ?? ""} onValueChange={(value) => setAnswers({ ...answers, [question.key]: value })} className="flex w-auto gap-6" aria-label={question.text}>
                    <Label className="font-normal"><RadioGroupItem value="yes" /> Có</Label>
                    <Label className="font-normal"><RadioGroupItem value="no" /> Không</Label>
                  </RadioGroup>
                </fieldset>
              ))}
              <FormField label="Ghi chú cho người dùng" hint="Bắt buộc khi yêu cầu bổ sung hoặc từ chối." error={error}>
                {(control) => <Textarea {...control} rows={3} value={note} onChange={(event) => setNote(event.target.value)} />}
              </FormField>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => decide("REJECTED", "Đã từ chối hồ sơ")}>Từ chối</Button>
                <Button variant="outline" onClick={() => decide("NEEDS_INFO", "Đã yêu cầu bổ sung")}>Yêu cầu bổ sung</Button>
                <Button onClick={() => decide("VERIFIED", "Đã duyệt hồ sơ")}>Duyệt hồ sơ</Button>
              </div>
            </div>
          )}
        </SectionCard>
      </div>
    </>
  )
}

type User = { id: string; name: string; email: string; role: string; joined: string; active: boolean }
const USERS: User[] = [
  { id: "1", name: "Nguyễn Văn Hòa", email: "hoa@example.com", role: "Người bán", joined: "2026-10-12", active: true },
  { id: "2", name: "Trần Minh Anh", email: "minhanh@example.com", role: "Người mua", joined: "2026-10-20", active: true },
  { id: "3", name: "Lê Thu Hà", email: "thuha@example.com", role: "Điều phối viên", joined: "2026-09-03", active: true },
  { id: "4", name: "Lê Văn Tâm", email: "tam@example.com", role: "Người bán", joined: "2026-11-02", active: false },
]

const USER_FILTERS: Filter<User>[] = [
  { key: "role", label: "Vai trò", options: optionsOf(USERS, (user) => user.role) },
  { key: "active", label: "Tài khoản", options: [{ value: "on", label: "Đang dùng", test: (user) => user.active }, { value: "off", label: "Đã khóa", test: (user) => !user.active }] },
]

export function AdminUsers() {
  const [users, setUsers] = useState(USERS)
  const { rows, bar } = useFilters(users, (user) => user.name + " " + user.email, USER_FILTERS)
  const setActive = (id: string, active: boolean) => {
    setUsers((now) => now.map((user) => (user.id === id ? { ...user, active } : user)))
    toast[active ? "success" : "warning"](active ? "Đã mở lại tài khoản" : "Đã khóa tài khoản")
  }
  const columns: Column<User>[] = [
    { key: "name", header: "Người dùng", mobile: "title", sort: (user) => user.name, cell: (user) => <CellPair main={user.name} sub={user.email} /> },
    { key: "role", header: "Vai trò", sort: (user) => user.role, cell: (user) => user.role },
    { key: "joined", header: "Ngày tham gia", align: "right", sort: (user) => user.joined, cell: (user) => formatDate(user.joined) },
    { key: "active", header: "Tài khoản", mobile: "corner", cell: (user) => <ToneBadge tone={user.active ? "success" : "neutral"} icon={user.active ? undefined : Ban}>{user.active ? "Đang dùng" : "Đã khóa"}</ToneBadge> },
    { key: "menu", header: "Thao tác", align: "right", mobile: "action", cell: (user) => (
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="sm" aria-label={`Thao tác với ${user.name}`}><MoreHorizontal /> <span className="md:sr-only">Thao tác</span></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          {user.active ? <DropdownMenuItem variant="destructive" onSelect={() => setActive(user.id, false)}><Ban /> Khóa tài khoản</DropdownMenuItem> : <DropdownMenuItem onSelect={() => setActive(user.id, true)}><RotateCcw /> Mở lại tài khoản</DropdownMenuItem>}
        </DropdownMenuContent>
      </DropdownMenu>
    ) },
  ]
  return (
    <>
      <PageHeader title="Người dùng" accent="dùng" description="Tìm, khóa hoặc mở lại tài khoản." />
      <FilterBar {...bar} placeholder="Tên hoặc email" noun="tài khoản" />
      {rows.length ? <DataTable caption="Danh sách người dùng" columns={columns} rows={rows} rowKey={(user) => user.id} /> : <EmptyState title="Không tìm thấy người dùng" description="Thử tên khác hoặc xóa bộ lọc." action={<Button variant="outline" onClick={bar.onClear}>Xóa lọc</Button>} />}
    </>
  )
}

export function LoginPage() {
  const [show, setShow] = useState(false)
  return (
    <div className="grid min-h-svh lg:grid-cols-2">
      <div className="band relative flex min-h-72 flex-col justify-between overflow-hidden p-5 md:p-10">
        <img src={photo} alt="" className="absolute inset-0 size-full object-cover object-[65%_50%]" />
        <span aria-hidden className="absolute inset-0 bg-linear-to-t from-background via-background/45 to-background/20" />
        <span aria-hidden className="absolute inset-x-0 top-0 h-56 bg-linear-to-b from-background/90 to-transparent" />
        <Logo className="logo-large" />
        <div className="relative max-w-lg">
          <p className="title text-4xl md:text-5xl"><TwoTone text="Độ tươi có hạn chót" accent="có hạn chót" /></p>
          <ul className="mt-4 flex flex-col gap-1.5">
            {["Người bán và người mua đều được xác minh danh tính", "Báo giá và điều kiện giao hàng rõ ràng trước khi chốt", "Mỗi đơn hàng ghi lại đầy đủ nghĩa vụ của hai bên"].map((text) => <li key={text} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-primary" /> {text}</li>)}
          </ul>
        </div>
      </div>
      <div className="flex flex-col justify-center px-4 py-10">
        <div className="mx-auto w-full max-w-sm">
          <h1 className="title mb-5 text-3xl"><TwoTone text="Đăng nhập" accent="nhập" /></h1>
          <form className="flex flex-col gap-4" onSubmit={(event) => { event.preventDefault(); toast.info("Trang mẫu không đăng nhập thật") }}>
            <FormField label="Email hoặc số điện thoại">{(control) => <Input {...control} autoComplete="username" />}</FormField>
            <FormField label="Mật khẩu">
              {(control) => (
                <InputGroup>
                  <InputGroupInput {...control} type={show ? "text" : "password"} autoComplete="current-password" />
                  <InputGroupAddon align="inline-end"><InputGroupButton size="icon-sm" aria-label={show ? "Ẩn mật khẩu" : "Hiện mật khẩu"} onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}</InputGroupButton></InputGroupAddon>
                </InputGroup>
              )}
            </FormField>
            <Button type="submit">Đăng nhập</Button>
          </form>
          <Button asChild variant="link" className="mt-4 px-0"><Link to="/trang-mau">Về thư viện mẫu</Link></Button>
        </div>
      </div>
    </div>
  )
}

export function NotInSample() {
  return <div className="pt-10"><EmptyState title="Trang này chưa có trong bộ mẫu" description="Khi làm, hãy dùng lại khung danh sách, chi tiết hoặc form đã có." action={<Button asChild variant="outline"><Link to="/trang-mau">Xem các trang mẫu</Link></Button>} /></div>
}
