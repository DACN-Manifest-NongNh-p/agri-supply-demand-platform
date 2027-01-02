import { useEffect, useState, type ReactNode } from "react"
import { Code, Menu, Moon, Sun } from "lucide-react"
import { Link, NavLink, Outlet, useLocation } from "react-router-dom"
import { useTheme } from "@/lib/theme"
import { cn } from "@/lib/utils"
import { Logo, useMenuBar } from "@/components/farmora/logo"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { PAGES } from "./pages"

const GROUPS = ["Bắt đầu", "Chuẩn chung", "Component", "Áp dụng"]

export function GalleryLayout() {
  const { pathname } = useLocation()
  const { theme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const { bar, compact } = useMenuBar(pathname)
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  const menu = (
    <nav aria-label="Mục lục thư viện" className="flex flex-col gap-4">
      {GROUPS.map((group) => (
        <div key={group}>
          <p className="px-3 pb-1 text-sm font-medium text-muted-foreground">{group}</p>
          {PAGES.filter((page) => page.group === group).map((page) => (
            <NavLink key={page.path} to={page.path} end onClick={() => setOpen(false)} className={({ isActive }) => cn("block rounded-lg px-3 py-1.5 hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none", isActive && "bg-accent font-semibold text-accent-foreground")}>
              {page.label}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  )
  return (
    <div className="min-h-svh">
      <header ref={bar} className="band glass sticky top-0 z-40">
        <div className="flex h-14 items-center gap-3 px-4">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Mở mục lục"><Menu /></Button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader><SheetTitle>Mục lục</SheetTitle><SheetDescription className="sr-only">Các trang trong thư viện mẫu</SheetDescription></SheetHeader>
              <div className="overflow-y-auto p-3">{menu}</div>
            </SheetContent>
          </Sheet>
          <Link to="/" aria-label="Farmora UI mẫu, về trang giới thiệu" className="flex items-center gap-3 font-medium"><Logo compact={compact} /> UI mẫu</Link>
          <Button variant="ghost" size="icon" className="ml-auto" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label={theme === "dark" ? "Dùng nền sáng" : "Dùng nền tối"}>
            {theme === "dark" ? <Sun /> : <Moon />}
          </Button>
        </div>
      </header>
      <div className="flex">
        <aside className="sticky top-14 h-[calc(100svh-3.5rem)] w-60 shrink-0 overflow-y-auto border-r bg-card p-3 max-lg:hidden">{menu}</aside>
        <main className="min-w-0 flex-1 px-4 py-6 lg:px-8"><div className="mx-auto max-w-5xl"><Outlet /></div></main>
      </div>
    </div>
  )
}

export function Intro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="title text-3xl">{title}</h1>
      <p className="mt-1 max-w-3xl text-muted-foreground">{children}</p>
    </header>
  )
}

/** Một ví dụ: tên, khi nào dùng, component thật và đoạn mã ngắn. */
export function Demo({ title, use, code, children, plain }: { title: string; use?: string; code?: string; children: ReactNode; plain?: boolean }) {
  const [show, setShow] = useState(false)
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-end justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">{title}</h2>
          {use && <p className="mt-1 text-muted-foreground">{use}</p>}
        </div>
        {code && <Button variant="ghost" size="sm" aria-expanded={show} onClick={() => setShow(!show)}><Code /> {show ? "Ẩn mã" : "Xem mã"}</Button>}
      </div>
      <div className={cn(!plain && "rounded-xl bg-card ring-1 ring-border p-4")}>{children}</div>
      {show && <pre className="mt-3 overflow-x-auto rounded-xl border bg-muted p-4 text-sm"><code>{code}</code></pre>}
    </section>
  )
}

export function Rules({ yes, no }: { yes: string[]; no: string[] }) {
  return (
    <div className="mb-8 grid gap-4 sm:grid-cols-2">
      {[["Nên", yes, "text-success"], ["Không nên", no, "text-destructive"]].map(([title, items, color]) => (
        <section key={title as string} className="rounded-xl bg-card ring-1 ring-border p-4">
          <h2 className={cn("mb-2 font-semibold", color as string)}>{title as string}</h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">{(items as string[]).map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
      ))}
    </div>
  )
}
