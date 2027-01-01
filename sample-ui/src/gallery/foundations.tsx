import { useEffect, useState } from "react"
import { Banknote, Bell, CalendarDays, ClipboardCheck, Megaphone, MessageSquare, Package, ShieldCheck, ShoppingBasket, Sprout, Truck, Users } from "lucide-react"
import { Link } from "react-router-dom"
import { formatDate, formatDateTime, formatKg, formatMoney, formatPrice, type Lang } from "@/lib/format"
import { priceIn, useUnits, weightBoth, WEIGHTS, type Unit } from "@/lib/units"
import { UnitSwitch } from "@/components/farmora/unit-switch"
import { useTheme } from "@/lib/theme"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { QuantityMeter, SectionCard } from "@/components/farmora/display"
import { Demo, Intro, Rules } from "./layout"

const TEMPLATE_GROUPS: [string, [string, string, string][]][] = [
  ["Người bán", [["Tổng quan bán hàng", "/mau/supplier", "Quy trình bán, vé việc, ghép yêu cầu, lịch mùa"], ["Nguồn hàng", "/mau/supplier/lots", "Bảng có dòng tổng, lịch giao hàng"], ["Yêu cầu mua", "/mau/supplier/demands", "Đối chiếu điều kiện, báo giá trong ngăn bên phải"], ["Đăng nguồn hàng", "/mau/supplier/lots/new", "Form chia nhóm, tóm tắt tin bán"], ["Hồ sơ xác minh", "/mau/supplier/verification", "Form một trang có tải ảnh"], ["Đơn hàng", "/mau/supplier/orders/DH-1042", "Tiến độ, nghĩa vụ hai bên, điều kiện đã chốt"]]],
  ["Người mua", [["Tổng quan mua hàng", "/mau/buyer", "Quy trình mua, vé việc, trục giá, hàng đang vào mùa"], ["Chợ nông sản", "/mau/buyer/market", "Thẻ hàng hoặc bảng so sánh, 5 tiêu chí lọc"], ["Chi tiết hàng", "/mau/buyer/market/lot", "Điều kiện chào bán, đặt mua"], ["So sánh báo giá", "/mau/buyer/demands", "Từng báo giá so với điều kiện đã đưa ra"], ["Danh sách đơn hàng", "/mau/buyer/orders", "Tới lượt ai, hạn ngày nào"]]],
  ["Điều phối viên và quản trị", [["Hồ sơ chờ duyệt", "/mau/coordinator", "Hàng đợi có thời hạn và dấu hiệu cần kiểm tra"], ["Duyệt hồ sơ", "/mau/coordinator/review", "Ảnh, thông tin, ba câu hỏi"], ["Người dùng", "/mau/admin/users", "Bảng có thao tác trên từng dòng"], ["Đăng nhập", "/mau/login", "Trang ngoài hệ thống"]]],
]

export function Overview() {
  return (
    <>
      <Intro title="Thư viện giao diện Farmora">Chuẩn chung, component và trang mẫu cho nền tảng giao dịch nông sản. Chạy bằng dữ liệu giả, tách khỏi frontend hiện tại.</Intro>
      <div className="mb-8 grid gap-3 sm:grid-cols-2">
        {[["/mau-sac", "Chuẩn chung", "Màu, chữ, khoảng cách, biểu tượng và cách viết số."], ["/nut", "Component", "Từng component với các trạng thái và đoạn mã."], ["/nghiep-vu", "Khung nghiệp vụ", "Quy trình, việc cần xử lý, đối chiếu điều kiện, nghĩa vụ."], ["/trang-mau", "Trang mẫu", "15 trang ghép từ component, bấm được."]].map(([to, title, text]) => (
          <Link key={to} to={to} className="rounded-xl bg-card p-4 ring-1 ring-border hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <h2 className="font-semibold">{title}</h2>
            <p className="mt-0.5 text-muted-foreground">{text}</p>
          </Link>
        ))}
      </div>
      <Demo title="Sáu nguyên tắc" plain>
        <ol className="flex flex-col divide-y rounded-xl bg-card px-4 ring-1 ring-border">
          {[["Hình ảnh phải mang thông tin", "Màu cuống vé là độ gấp, hình quả là loại hàng, vị trí trên trục là mức giá. Bỏ đi mà không mất thông tin thì đừng vẽ."], ["Mỗi khối trả lời một câu hỏi", "Đang ở bước nào, tới lượt ai, điều kiện nào lệch, hạn ngày nào."], ["Chức năng nằm ngay trên màn hình", "Mỗi bước, mỗi vé, mỗi thẻ hàng đều ghi rõ người dùng làm được gì tiếp, không giấu trong menu."], ["Cho xem và cho so sánh", "Thẻ hàng để xem nhanh, bảng để so số. Trang nhiều hàng có cả hai."], ["Giải thích ngay tại chỗ", "Mỗi khối có một câu mô tả. Nhãn nói đủ nghĩa, không cần đoán."], ["Dùng lại, không vẽ lại", "Thiếu component thì thêm vào thư viện trước, rồi mới ghép vào trang."]].map(([title, text]) => (
            <li key={title} className="py-3"><p className="font-semibold">{title}</p><p className="text-muted-foreground">{text}</p></li>
          ))}
        </ol>
      </Demo>
    </>
  )
}

const COLORS: [string, [string, string, string][]][] = [
  ["Nền và chữ", [["background", "foreground", "Nền trang và chữ chính"], ["card", "foreground", "Nền thẻ, ô nhập, menu"], ["muted", "muted-foreground", "Nền phụ và chữ phụ"], ["accent", "accent-foreground", "Khi rê chuột hoặc đang chọn"]]],
  ["Thương hiệu", [["primary", "primary-foreground", "Nút chính, liên kết, tiến độ"], ["lime", "lime-foreground", "Mục đang mở trên menu dưới, nút trò chuyện"], ["mango", "mango-foreground", "Việc gấp hôm nay, bước đang làm"], ["tint", "foreground", "Khối cần làm ngay"], ["secondary", "secondary-foreground", "Khối phụ, dòng trong bảng, bộ lọc đang bật"]]],
  ["Trạng thái", [["success-soft", "success", "Đạt, đang hoạt động"], ["warning-soft", "warning", "Cần người dùng xử lý"], ["destructive-soft", "destructive", "Lỗi, từ chối, xóa"], ["info-soft", "info", "Đang diễn ra, để biết"]]],
]

/** Tỷ lệ tương phản WCAG giữa hai màu hex. */
function contrast(a: string, b: string) {
  const light = (hex: string) => {
    const full = hex.length === 4 ? hex.replace(/[^#]/g, "$&$&") : hex
    const [r, g, bl] = [1, 3, 5].map((at) => {
      const value = parseInt(full.slice(at, at + 2), 16) / 255
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [x, y] = [light(a), light(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

export function Colors() {
  const { theme } = useTheme()
  const [values, setValues] = useState<Record<string, string>>({})
  useEffect(() => {
    const style = getComputedStyle(document.documentElement)
    setValues(Object.fromEntries(COLORS.flatMap(([, rows]) => rows.flatMap(([bg, fg]) => [bg, fg])).map((name) => [name, style.getPropertyValue(`--${name}`).trim()])))
  }, [theme])
  return (
    <>
      <Intro title="Màu">Chỉ dùng tên màu, không viết mã hex trong trang. Đổi giá trị ở index.css thì toàn hệ thống đổi theo, kể cả nền tối.</Intro>
      {COLORS.map(([group, rows]) => (
        <Demo key={group} title={group} plain>
          <div className="grid gap-4 sm:grid-cols-2">
            {rows.map(([bg, fg, use]) => {
              const ratio = values[bg] && values[fg] ? contrast(values[bg], values[fg]) : 0
              return (
                <div key={bg} className="overflow-hidden rounded-xl bg-card ring-1 ring-border">
                  <div className="flex h-14 items-center justify-between px-4 font-semibold" style={{ background: `var(--${bg})`, color: `var(--${fg})` }}>
                    Xoài Cát Hòa Lộc <span className="tabular text-sm font-medium">{ratio.toFixed(1)} : 1</span>
                  </div>
                  <div className="border-t p-3"><p className="font-medium">bg-{bg}, text-{fg}</p><p className="text-sm text-muted-foreground">{values[bg]} và {values[fg]}</p><p className="mt-1">{use}</p></div>
                </div>
              )
            })}
          </div>
        </Demo>
      ))}
      <Demo title="Ba nền của khối" use="Component bên trong tự đổi màu theo nền. Chọn nền theo vai trò của khối." code={`<SectionCard tone="leaf" title="Đặt mua">...</SectionCard>`} plain>
        <div className="grid gap-4 md:grid-cols-3">
          {([[undefined, "Mặc định", "Khối đọc và form"], ["soft", "soft", "Khối phụ đi kèm: tóm tắt, lịch sử"], ["leaf", "leaf", "Khối cần làm ngay, mỗi trang một khối"]] as const).map(([tone, name, use]) => (
            <SectionCard key={name} tone={tone} title={name} description={use}><QuantityMeter sold={1000} total={3500} /><Button size="sm" className="mt-3">Nút chính</Button></SectionCard>
          ))}
        </div>
      </Demo>
      <Rules yes={["Dùng nền trơn cho trang và thẻ.", "Đi kèm màu trạng thái luôn có biểu tượng, và có chữ hoặc chú thích khi chạm vào.", "Giữ tương phản chữ từ 4,5 : 1 trở lên."]} no={["Đặt ảnh sau nội dung, trừ khối mở đầu có phủ xanh.", "Dùng xanh nhạt làm nền trang hoặc nền khối. Nền là màu trung tính, xanh dành cho chỗ bấm được.", "Đặt hai màu mạnh cạnh nhau, ví dụ nút xanh đậm trên khối vàng tươi.", "Dùng nền xanh rừng ngoài thanh menu, khối mở đầu, tiến độ đơn hàng và trang đăng nhập. Mỗi khối chỉ có một điểm đậm là nút chính."]} />
    </>
  )
}

const SIZES: [string, string, string, string][] = [
  ["title text-5xl", "title text-5xl", "56px", "Chỉ ở trang đăng nhập"],
  ["title text-4xl", "title text-4xl", "40px", "Tiêu đề trong khối mở đầu"],
  ["title text-3xl", "title text-3xl", "30px", "Tiêu đề trang. Con số chính dùng font-heading, không in hoa"],
  ["text-2xl font-bold", "text-2xl", "20px", "Tiêu đề nhóm"],
  ["text-lg font-semibold", "text-lg", "16px", "Tiêu đề khối, tổng tiền"],
  ["text-base", "text-base", "14px", "Nội dung, nút, ô nhập, bảng"],
  ["text-sm", "text-sm", "13px", "Mô tả phụ, tiêu đề cột"],
  ["text-xs", "text-xs", "12px", "Nhãn trạng thái, giờ gửi tin"],
]

export function Typography() {
  return (
    <>
      <Intro title="Chữ">Anton in hoa cho tiêu đề trang, phần cuối tô cam để nhấn điều cần nhớ; Anton cũng dùng cho con số chính. Inter cho mọi thứ còn lại: rõ ở cỡ nhỏ, số dễ đọc trong bảng và có đủ dấu tiếng Việt. Có tám cỡ; các cỡ khác đã bị tắt nên không dùng được. Trên điện thoại, chữ nội dung tự tăng lên 16px để đọc được ngoài trời.</Intro>
      <Demo title="Tám cỡ chữ"><div className="flex flex-col divide-y">{SIZES.map(([className, name, px, use]) => (<div key={name} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3 first:pt-0 last:pb-0"><span className={className}>Nông sản sạch từ vườn</span><span className="text-sm text-muted-foreground">{name}, {px}. {use}</span></div>))}</div></Demo>
      <Rules yes={["Viết hoa chữ cái đầu câu: “Đăng nguồn hàng”.", "Để số căn phải và thẳng cột trong bảng."]} no={["Viết HOA nút, nhãn hoặc tiêu đề khối. Chỉ tiêu đề trang in hoa.", "Dùng cỡ 12px cho thông tin người dùng cần để quyết định."]} />
    </>
  )
}

export function Spacing() {
  return (
    <>
      <Intro title="Khoảng cách, bo góc, đổ bóng">Mọi khoảng cách là bội số của 4px. Khoảng cách nhỏ nối các phần liên quan, khoảng cách lớn tách các phần khác nhau.</Intro>
      <Demo title="Khoảng cách">
        <div className="flex flex-col gap-3">
          {[["gap-1", 4, "Biểu tượng và chữ rất nhỏ"], ["gap-2", 8, "Nhãn và ô nhập, các nút cạnh nhau"], ["gap-3", 12, "Giữa các ô lọc, giữa các dòng thông tin"], ["gap-4", 16, "Giữa các khối trong trang, giữa các ô trong form, lề trong của thẻ"], ["pt-6", 24, "Từ thanh menu tới tiêu đề trang"]].map(([name, px, use]) => (
            <div key={name} className="flex items-center gap-4"><span className="w-28 shrink-0 font-medium">{name}, {px}px</span><span aria-hidden className="h-5 shrink-0 rounded-sm bg-primary" style={{ width: px }} /><span className="text-muted-foreground">{use}</span></div>
          ))}
        </div>
      </Demo>
      <Demo title="Bo góc"><div className="grid gap-4 sm:grid-cols-3">{[["rounded-full", "tròn hai đầu", "Nút, nhãn trạng thái, tab"], ["rounded-lg", "10px", "Ô nhập, dòng trong bảng, thông báo"], ["rounded-xl", "16px", "Thẻ, vé, hộp thoại"]].map(([className, px, use]) => (<div key={className} className={`border border-input p-4 ${className}`}><p className="font-medium">{className}, {px}</p><p className="text-muted-foreground">{use}</p></div>))}</div></Demo>
      <Demo title="Đổ bóng" use="Bóng đậm dành cho thứ đang nổi lên trên.">
        <div className="grid gap-6 sm:grid-cols-3">{[["border", "Chỉ viền", "Thẻ thường, không đổ bóng"], ["border shadow-md", "shadow-md", "Menu, danh sách thả xuống"], ["border shadow-lg", "shadow-lg", "Cửa sổ trò chuyện"]].map(([className, name, use]) => (<div key={name} className={`rounded-xl bg-card p-4 ${className}`}><p className="font-medium">{name}</p><p className="text-muted-foreground">{use}</p></div>))}</div>
      </Demo>
      <Demo title="Ba mốc màn hình">
        <Table><TableHeader><TableRow><TableHead>Mốc</TableHead><TableHead>Từ</TableHead><TableHead>Thay đổi</TableHead></TableRow></TableHeader><TableBody>{[["sm", "640px", "Form hai cột"], ["md", "768px", "Thẻ thành bảng, menu dưới thành menu trên"], ["lg", "1024px", "Trang hai cột, có khối tóm tắt bên phải"], ["xl", "1280px", "Bảng nhiều cột hiện đủ, không cần ghim cột thao tác"]].map((row) => (<TableRow key={row[0]}>{row.map((cell) => <TableCell key={cell} className="whitespace-normal">{cell}</TableCell>)}</TableRow>))}</TableBody></Table>
      </Demo>
    </>
  )
}

export function Icons() {
  return (
    <>
      <Intro title="Biểu tượng">Dùng lucide-react, nét mảnh, một màu. Mỗi khái niệm chỉ có một biểu tượng trên toàn hệ thống.</Intro>
      <Demo title="Từ điển biểu tượng"><ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{([[Sprout, "Chợ nông sản"], [Package, "Nguồn hàng"], [Megaphone, "Yêu cầu mua"], [ShoppingBasket, "Đơn hàng"], [Truck, "Giao hàng"], [Banknote, "Thanh toán"], [ShieldCheck, "Xác minh"], [ClipboardCheck, "Duyệt hồ sơ"], [CalendarDays, "Ngày"], [MessageSquare, "Tin nhắn"], [Bell, "Thông báo"], [Users, "Người dùng"]] as const).map(([Icon, name]) => (<li key={name} className="flex flex-col items-center gap-2 rounded-lg border p-4 text-center"><Icon className="size-6" />{name}</li>))}</ul></Demo>
      <Rules yes={["16px trong nút và bảng, 24px ở menu dưới của điện thoại.", "Nút chỉ có biểu tượng phải có aria-label."]} no={["Đặt biểu tượng vào ô vuông nhiều màu.", "Dùng biểu tượng thay cho chữ ở hành động quan trọng."]} />
    </>
  )
}

const CRATE: Unit = { code: "pack", label: "thùng", kg: 10 }
const TON = WEIGHTS[2]

/** Cùng một giá trị ở ba nơi: lưu, so sánh, cam kết. */
function UnitExamples() {
  const units = useUnits()
  const rows: [string, number, number, Unit][] = [["Thùng 10 kg", 3500, 37000, CRATE], ["Tấn", 4000, 18500, TON]]
  return (
    <div className="flex flex-col gap-4">
      <div><UnitSwitch /></div>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader><TableRow><TableHead>Người bán khai theo</TableHead><TableHead className="text-right">Giá khai</TableHead><TableHead className="text-right">Trong bảng ({units.unit.price})</TableHead><TableHead className="text-right">Trên đơn hàng</TableHead></TableRow></TableHeader>
          <TableBody>{rows.map(([name, kg, price, unit]) => (<TableRow key={name}><TableCell className="font-medium">{name}</TableCell><TableCell className="tabular text-right">{priceIn(price, unit)}</TableCell><TableCell className="tabular text-right">{units.number("price", price)}</TableCell><TableCell className="tabular text-right">{weightBoth(kg, unit)}</TableCell></TableRow>))}</TableBody>
        </Table>
      </div>
      <ul className="flex list-disc flex-col gap-1.5 pl-5">
        <li>Lưu, cộng và sắp xếp luôn theo kg và ₫. Không cộng tấn với thùng.</li>
        <li>“Thùng”, “sọt”, “bao” chỉ có nghĩa khi đi kèm khối lượng tịnh, vì mỗi người bán đóng một kiểu.</li>
        <li>Bảng và thẻ hàng dùng đơn vị người xem chọn. Đơn hàng, báo giá và hộp xác nhận luôn ghi kg và ₫, đơn vị gốc nằm trong ngoặc.</li>
        <li>Ngoại tệ là số tham khảo, luôn đi kèm tỷ giá và ngày. Không dùng để chốt đơn.</li>
      </ul>
    </div>
  )
}

export function Writing() {
  const [lang, setLang] = useState<Lang>("vi")
  const day = "2026-12-28T08:30:00"
  return (
    <>
      <Intro title="Cách viết và định dạng số">Người dùng đọc nhanh, nhiều người không quen thuật ngữ. Viết ngắn, nói rõ việc cần làm, và viết số theo đúng một kiểu.</Intro>
      <Demo title="Số, tiền, ngày" use="Lấy từ lib/format.ts, đổi theo ngôn ngữ." code={`formatMoney(18500000)      // 18.500.000 ₫\nformatPrice(37000)         // 37.000 ₫/kg\nformatKg(2600)             // 2.600 kg\nformatDate("2026-12-28")   // 28/12/2026`}>
        <div className="mb-4 flex gap-2"><Button size="sm" variant={lang === "vi" ? "default" : "outline"} aria-pressed={lang === "vi"} onClick={() => setLang("vi")}>Tiếng Việt</Button><Button size="sm" variant={lang === "en" ? "default" : "outline"} aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</Button></div>
        <dl className="grid gap-4 sm:grid-cols-2">{[["Tổng tiền", formatMoney(18500000, lang)], ["Đơn giá", formatPrice(37000, lang)], ["Khối lượng", formatKg(2600, lang)], ["Ngày", formatDate(day, lang)], ["Ngày giờ", formatDateTime(day, lang)]].map(([label, value]) => (<div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="tabular font-semibold">{value}</dd></div>))}</dl>
      </Demo>
      <Demo title="Nhiều đơn vị tính" use="Bấm nút để đổi thử. Mọi bảng và thẻ hàng trong bộ mẫu đổi theo cùng lúc.">
        <UnitExamples />
      </Demo>
      <Demo title="Từ ngữ thống nhất">
        <Table><TableHeader><TableRow><TableHead>Đang dùng</TableHead><TableHead>Viết lại</TableHead></TableRow></TableHeader><TableBody>{[["Supply lot", "Nguồn hàng"], ["Demand", "Yêu cầu mua"], ["Proposal", "Báo giá"], ["Transaction, term sheet, contract", "Đơn hàng"], ["Production area", "Vườn"], ["Submit for verification", "Gửi hồ sơ"], ["NEEDS_ADDITIONAL_INFORMATION", "Cần bổ sung"]].map(([old, now]) => (<TableRow key={old}><TableCell className="wrap-anywhere whitespace-normal text-muted-foreground">{old}</TableCell><TableCell className="font-medium whitespace-normal">{now}</TableCell></TableRow>))}</TableBody></Table>
      </Demo>
      <Rules yes={["“Số CCCD gồm 12 chữ số.”", "“Chốt đơn”, “Gửi hồ sơ”: nút nói đúng việc sẽ xảy ra.", "“Điều phối viên sẽ đọc được lý do này.”"]} no={["“Dữ liệu không hợp lệ.”", "“OK”, “Xác nhận”, “Submit”.", "Mã quy tắc nghiệp vụ như BR-B0-12 trên màn hình."]} />
    </>
  )
}

export function Templates() {
  return (
    <>
      <Intro title="Trang mẫu">Các trang chạy được, ghép hoàn toàn từ component trong thư viện. Hãy thử thu nhỏ cửa sổ để xem bản điện thoại, và gửi form trống để xem báo lỗi.</Intro>
      {TEMPLATE_GROUPS.map(([group, rows]) => (<Demo key={group} title={group} plain><div className="grid gap-3 sm:grid-cols-2">{rows.map(([name, to, note]) => (<Link key={to} to={to} className="rounded-xl bg-card ring-1 ring-border p-4 transition-shadow hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"><p className="font-semibold">{name}</p><p className="text-muted-foreground">{note}</p></Link>))}</div></Demo>))}
    </>
  )
}

const MAPPING: [string, [string, string][]][] = [
  ["Nút, ô nhập, form", [[".ph-btn và các biến thể trong 13 file CSS", "Button"], ["Field, FormSection, FormError, FormProblem", "FormField, FormSection, Notice"], ["Combobox, ProductPicker, AddressPicker, ProvinceInput", "Combobox"], ["DateField", "DatePicker, DateRangePicker"], ["DocFieldInput, PaperFields, DocumentChecklist", "FileUpload"]]],
  ["Điều hướng", [["BuyerTopBar, AreaTopBar, AreaSidebar", "AppShell"], ["Footer trong Closing.tsx", "Footer (có sẵn trong AppShell)"], ["Tabs tự viết ở ContractPage, TermSheetPage, BuyOrdersPage, PlansPage", "Tabs"], ["ListToolbar, FilterDrawer, FilterModal, FilterChips", "useFilters, FilterBar"], ["Pager", "Pager"], ["ProfileMenu, NotificationBell", "UserMenu, Notifications"]]],
  ["Hiển thị dữ liệu", [["DataTable và 36 thẻ table viết tay", "DataTable"], ["Pill, StatusPill, StatusBadge, LotStatusPill, PlanStatusPill", "StatusBadge, StatusIcon, ToneBadge"], ["Kpi, Stat, TradeKpiBar", "ProcessBar"], ["DashCard, .ph-card", "SectionCard"], ["DashRow", "WorkList"], ["Facts, TermSummaryGrid, ConfirmFacts", "DetailList"], ["Bars", "BarList"], ["QuantityMeter, PlanMeter", "QuantityMeter"], ["CalendarGrid, HarvestPreview", "DeliverySchedule"], ["MatchHero, MatchScore", "MatchPair, TermsCompare"], ["DeliveryCard, RouteProgress", "Route"], ["Ô No photo yet", "LotPicture, PhotoGallery"], ["Danh sách nghĩa vụ trong ContractPage", "DutyTable"], ["ProducerBadge, VerifiedBadge", "IdentityIcon, OriginIcon"]]],
  ["Tiến độ và phản hồi", [["LifecycleSteps, MiniSteps, Steps, ReviewTrack", "Steps"], ["History, Timeline", "History"], ["Countdown, TimeLeft", "Countdown"], ["AreaModal, ModalPopup, ReasonDialog, ConfirmButton", "ConfirmDialog, ReasonDialog, Dialog"], ["SideDrawer, PartyDrawer", "ProductDialog, RecordSheet"], ["VerificationBanner, SellingBanner, GateNote, AnnouncementBanner", "Notice"], ["DashEmpty, Empty, LoadFailed, Loading", "EmptyState, LoadError, ListSkeleton"], ["MessagesPage, ChatWidget", "MessagesButton, ChatDock, MessageThread"]]],
]

export function Mapping() {
  return (
    <>
      <Intro title="Bảng thay thế">Component hiện tại bên trái, component mẫu thay cho nó bên phải. Khi chuyển một trang, thay hết theo bảng này rồi xóa CSS cũ của trang đó.</Intro>
      {MAPPING.map(([group, rows]) => (<Demo key={group} title={group} plain><div className="rounded-xl bg-card ring-1 ring-border"><Table><TableHeader><TableRow><TableHead className="w-3/5">Trong frontend hiện tại</TableHead><TableHead>Thay bằng</TableHead></TableRow></TableHeader><TableBody>{rows.map(([old, now]) => (<TableRow key={old}><TableCell className="wrap-anywhere whitespace-normal text-muted-foreground">{old}</TableCell><TableCell className="font-medium whitespace-normal">{now}</TableCell></TableRow>))}</TableBody></Table></div></Demo>))}
      <Demo title="Chưa đưa vào mẫu"><p>Đấu giá, khớp lệnh theo phiên, bảng giá, phụ lục hợp đồng và danh bạ vận chuyển chưa có mẫu, vì đã được đề xuất tạm ẩn khỏi MVP. Trang giới thiệu ngoài hệ thống cũng chưa làm.</p></Demo>
      <Demo title="Các bước chuyển một trang"><ol className="flex list-decimal flex-col gap-2 pl-5"><li>Chọn khung gần nhất: danh sách, chi tiết hoặc form.</li><li>Ghép component, nối dữ liệu thật.</li><li>Kiểm tra đủ bốn trạng thái: có dữ liệu, trống, đang tải, lỗi.</li><li>Kiểm tra ở khổ 375px và chỉ dùng bàn phím.</li><li>Xóa CSS cũ không còn trang nào dùng.</li></ol></Demo>
    </>
  )
}
