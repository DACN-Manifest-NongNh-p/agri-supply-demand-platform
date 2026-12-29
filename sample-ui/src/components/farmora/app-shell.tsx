import type { LucideIcon } from "lucide-react"
import { Bell, Check, ClipboardCheck, House, LayoutGrid, LogOut, Megaphone, MessageSquare, Moon, Package, ShieldCheck, ShoppingBasket, Sprout, Sun, Tags, TriangleAlert, Users } from "lucide-react"
import { useEffect, useLayoutEffect, useState } from "react"
import { Link, NavLink, Outlet, useLocation, useNavigationType, useParams } from "react-router-dom"
import logo from "@/assets/logo.png"
import { useTheme } from "@/lib/theme"
import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Sprig } from "@/components/farmora/crop-art"
import { ChatDock, MessagesButton, MessengerProvider } from "@/components/farmora/messenger"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

type NavEntry = { label: string; path: string; icon: LucideIcon; short?: string }

/** Mỗi vai trò tối đa 4 mục. Cùng một khung cho cả bốn khu vực, kể cả quản trị. */
const NAV: Record<string, { name: string; initials: string; org: string; items: NavEntry[] }> = {
  supplier: {
    name: "Nguyễn Văn Hòa",
    initials: "NH",
    org: "HTX Xoài Thuận Nam",
    items: [
      { label: "Tổng quan", path: "", icon: House },
      { label: "Nguồn hàng", path: "lots", icon: Package },
      { label: "Yêu cầu mua", path: "demands", icon: Megaphone },
      { label: "Đơn hàng", path: "orders", icon: ShoppingBasket },
    ],
  },
  buyer: {
    name: "Trần Minh Anh",
    initials: "MA",
    org: "Siêu thị GreenBasket",
    items: [
      { label: "Tổng quan", path: "", icon: House },
      { label: "Chợ nông sản", short: "Chợ", path: "market", icon: Sprout },
      { label: "Yêu cầu mua", path: "demands", icon: Megaphone },
      { label: "Đơn hàng", path: "orders", icon: ShoppingBasket },
    ],
  },
  coordinator: {
    name: "Lê Thu Hà",
    initials: "TH",
    org: "Điều phối viên",
    items: [
      { label: "Hồ sơ chờ duyệt", short: "Hồ sơ", path: "", icon: ClipboardCheck },
      { label: "Đơn hàng", path: "orders", icon: ShoppingBasket },
      { label: "Sự cố", path: "cases", icon: TriangleAlert },
    ],
  },
  admin: {
    name: "Phạm Quốc Bảo",
    initials: "QB",
    org: "Quản trị",
    items: [
      { label: "Tổng quan", path: "", icon: House },
      { label: "Người dùng", path: "users", icon: Users },
      { label: "Danh mục", path: "products", icon: Tags },
    ],
  },
}

/** Đã cuộn khỏi đầu trang chưa. Trang có khối rừng mở đầu thì tính từ lúc khối đó khuất sau thanh menu. */
function useScrolled(pathname: string) {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const onScroll = () => {
      const hero = document.querySelector("main > .band.full")
      setScrolled(hero ? hero.getBoundingClientRect().bottom < 56 : window.scrollY > 24)
    }
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [pathname])
  return scrolled
}

export function AppShell() {
  const { area = "supplier" } = useParams()
  const role = NAV[area] ?? NAV.supplier
  const { pathname } = useLocation()
  const scrolled = useScrolled(pathname)
  const navigation = useNavigationType()
  // Mở trang mới thì về đầu trang, nhất là khi bấm liên kết ở chân trang. Nút quay lại thì để trình duyệt lo.
  useLayoutEffect(() => {
    if (navigation !== "POP") window.scrollTo(0, 0)
  }, [pathname, navigation])
  const isActiveOf = (to: string, exact: boolean) => (exact ? pathname === to : pathname.startsWith(to))
  const link = (item: NavEntry) => `/mau/${area}${item.path && `/${item.path}`}`
  return (
    <MessengerProvider key={area} area={area}>
    <div className="flex min-h-svh flex-col">
      <a href="#noi-dung" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3">
        Tới nội dung chính
      </a>
      {/* Chỉ có trong bộ mẫu, không mang sang frontend. */}
      <div className="flex justify-center border-b bg-card py-1.5 text-sm">
        <Link to="/trang-mau" className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline">
          <LayoutGrid className="size-4" /> Trang mẫu. Về thư viện
        </Link>
      </div>
      <header className={cn("band sticky top-0 z-40 transition-colors duration-300", scrolled && "band-scrolled")}>
        <div className="mx-auto flex h-14 max-w-[78rem] items-center gap-6 px-4 md:max-lg:gap-2">
          <Link to={`/mau/${area}`} className="flex items-center gap-2 text-lg font-semibold">
            <img src={logo} alt="" className="size-8" />
            <span className="font-bold">Farmora</span>
          </Link>
          <nav aria-label="Menu chính" className="flex flex-1 items-center gap-1 max-md:hidden">
            {role.items.map((item) => (
              <NavLink key={item.label} to={link(item)} end={!item.path} className={({ isActive }) => cn("flex h-control items-center gap-2 rounded-full px-3.5 font-medium whitespace-nowrap text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:outline-none md:max-lg:gap-1.5 md:max-lg:px-2.5", isActive && "bg-accent font-semibold text-foreground")}>
                <item.icon aria-hidden className="size-4.5 shrink-0" />
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-1 max-md:ml-auto">
            <MessagesButton />
            <Notifications />
            <UserMenu name={role.name} org={role.org} initials={role.initials} area={area} />
          </div>
        </div>
      </header>
      <main id="noi-dung" className="page-grid flex-1 content-start pb-16">
        <Outlet />
      </main>
      <Footer area={area} links={role.items.map((item) => [item.label, link(item)])} />
      <nav aria-label="Menu chính" className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
        {role.items.map((item) => (
          <NavLink key={item.label} to={link(item)} end={!item.path} className={({ isActive }) => cn("flex flex-1 flex-col items-center gap-1 px-1 py-2 text-xs font-medium text-muted-foreground", isActive && "font-semibold text-foreground")}>
            <span className={cn("rounded-full px-4 py-1", isActiveOf(link(item), !item.path) && "bg-lime text-lime-foreground")}>
              <item.icon className="size-6" />
            </span>
            {item.short ?? item.label}
          </NavLink>
        ))}
      </nav>
      <ChatDock />
    </div>
    </MessengerProvider>
  )
}

/** Chân trang, cùng bố cục với trang chủ. Trên điện thoại chừa chỗ cho menu dưới. */
export function Footer({ area, links }: { area: string; links: [label: string, to: string][] }) {
  return (
    <footer className="soft relative overflow-hidden border-t pt-10 pb-36 md:pt-12 md:pb-6">
      <Sprig className="absolute -bottom-10 left-[38%] size-60 text-primary/5 max-md:hidden" />
      <div className="relative mx-auto max-w-[78rem] px-4 md:max-[86rem]:pr-20">
        <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16">
          <div className="max-w-sm">
            <Link to={`/mau/${area}`} className="inline-flex items-center gap-2 text-lg font-semibold">
              <img src={logo} alt="" className="size-8" />
              <span className="font-bold">Farmora</span>
            </Link>
            <p className="mt-3 text-muted-foreground">Chợ nông sản nơi người mua và người bán đã xác minh giao dịch nguồn hàng thật và xác nhận từng đơn.</p>
          </div>
          <nav aria-label="Chân trang" className="flex flex-wrap content-start gap-x-8 gap-y-3 md:justify-end md:pt-1">
            {links.map(([label, to]) => (
              <Link key={to} to={to} className="text-muted-foreground transition-colors hover:text-foreground">
                {label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-8 flex flex-wrap justify-between gap-x-6 gap-y-1 border-t pt-4 text-sm text-muted-foreground">
          <span>© {new Date().getFullYear()} Farmora</span>
          <span>Xác minh · Giao dịch · Xác nhận · Giao hàng</span>
        </div>
      </div>
    </footer>
  )
}

const NOTICES = [
  { id: 1, title: "Hồ sơ của bạn đã được duyệt", body: "Bạn có thể đăng bán ngay.", time: "10 phút trước", icon: ShieldCheck },
  { id: 2, title: "Có yêu cầu mua mới phù hợp", body: "YC-0218: 2.000 kg xoài Cát Hòa Lộc, giao tại TP. Hồ Chí Minh.", time: "2 giờ trước", icon: Megaphone },
  { id: 3, title: "Người mua đã nhận hàng", body: "Đơn DH-1042, đang chờ chuyển tiền.", time: "Hôm qua", icon: MessageSquare },
]

export function Notifications() {
  const [unread, setUnread] = useState([1, 2])
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Thông báo, ${unread.length} chưa đọc`} className="relative">
          <Bell className="size-5" />
          {unread.length > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-background" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={16} className="w-96 max-w-[calc(100vw-2rem)] gap-0 p-0">
        <div className="flex items-center justify-between gap-2 border-b py-2 pr-2 pl-4">
          <h2 className="font-semibold">Thông báo</h2>
          <Button variant="ghost" size="sm" disabled={!unread.length} onClick={() => setUnread([])}>
            <Check /> Đọc hết
          </Button>
        </div>
        <ul>
          {NOTICES.map((notice) => {
            const isNew = unread.includes(notice.id)
            return (
              <li key={notice.id} className="flex gap-3 border-b p-4 last:border-0">
                <notice.icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className={cn(isNew && "font-semibold")}>{notice.title}</p>
                  <p className="text-sm text-muted-foreground">{notice.body}</p>
                  <p className="text-sm text-muted-foreground">{notice.time}</p>
                </div>
                {isNew && (
                  <span className="mt-2 size-2.5 shrink-0 rounded-full bg-primary">
                    <span className="sr-only">Chưa đọc</span>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

export function UserMenu({ name, org, initials, area }: { name: string; org: string; initials: string; area: string }) {
  const { theme, setTheme } = useTheme()
  const [lang, setLang] = useState("vi")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-full p-1 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/60" aria-label={`Tài khoản ${name}`}>
        <Avatar className="size-8">
          <AvatarFallback className="bg-secondary text-sm font-semibold text-secondary-foreground">{initials}</AvatarFallback>
        </Avatar>
        <span className="max-lg:hidden"><span className="block text-sm font-medium">{org}</span><span className="block text-xs text-muted-foreground">{name}</span></span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <div className="px-2 py-2">
          <p className="font-semibold">{name}</p>
          <p className="text-sm text-muted-foreground">{org}</p>
        </div>
        <DropdownMenuSeparator />
        {(area === "supplier" || area === "buyer") && (
          <DropdownMenuItem asChild>
            <Link to="/mau/supplier/verification">
              <ShieldCheck /> Hồ sơ xác minh
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => setTheme(theme === "dark" ? "light" : "dark")}>
          {theme === "dark" ? <Sun /> : <Moon />} {theme === "dark" ? "Dùng nền sáng" : "Dùng nền tối"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Ngôn ngữ</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={lang} onValueChange={setLang}>
          <DropdownMenuRadioItem value="vi">Tiếng Việt</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/mau/login">
            <LogOut /> Đăng xuất
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
