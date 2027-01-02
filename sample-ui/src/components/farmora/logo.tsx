import { Fragment, useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import mark from "@/assets/logo-mark-dark.png"
import markOnLight from "@/assets/logo-mark.png"
import { cn } from "@/lib/utils"

/** Các chữ "armora" nét đậm, cong tròn như logo gốc: một nét cong và các thân chữ (rộng 28) kéo từ "top" xuống chân chữ. */
const LETTERS: { w: number; d: string; stems: number[]; top: number; leaf?: boolean }[] = [
  { w: 117, d: "M98 60a42 42 0 1 0-84 0a42 42 0 1 0 84 0", stems: [84], top: 4 },
  { w: 73, d: "M18 66C18 35 36 18 68 18", stems: [4], top: 58 },
  { w: 166, d: "M18 62C18 34 30 18 50 18S82 34 82 62C82 34 94 18 114 18S146 34 146 62", stems: [4, 68, 132], top: 56 },
  { w: 117, d: "M98 60a42 42 0 1 0-84 0a42 42 0 1 0 84 0", stems: [], top: 0, leaf: true },
  { w: 73, d: "M18 66C18 35 36 18 68 18", stems: [4], top: 58 },
  { w: 112, d: "M98 60a42 42 0 1 0-84 0a42 42 0 1 0 84 0", stems: [84], top: 4 },
]

/**
 * Logo Farmora: biểu tượng F và các chữ "armora". Kiểu dáng và chuyển động nằm ở .logo trong index.css; cỡ đổi theo cỡ chữ.
 * compact: chỉ trên thanh menu, true thì các chữ gấp vào sau biểu tượng. onPage: nằm trên nền trang, màu theo nền sáng hay tối.
 */
export function Logo({ compact, onPage, className }: { compact?: boolean; onPage?: boolean; className?: string }) {
  const id = useId().replace(/\W/g, "")
  return (
    <span className={cn("logo", onPage && "logo-page", className)} data-compact={compact}>
      <img src={mark} alt="" className={cn("logo-mark", onPage && "not-dark:hidden")} />
      {onPage && <img src={markOnLight} alt="" className="logo-mark dark:hidden" />}
      {LETTERS.map(({ w, d, stems, top, leaf }, i) => {
        const color = i > 2 ? "gold" : "green"
        const fill = `url(#${id}${i})`
        return (
          <svg key={i} aria-hidden viewBox={`0 0 ${w} 120`} className="logo-letter" style={{ "--i": i, "--x": (LETTERS.slice(0, i).reduce((sum, letter) => sum + letter.w, 0) * 1.3) / 120 } as CSSProperties} fill="none">
            <linearGradient id={`${id}${i}`} x1="0" y1="4" x2="0" y2="116" gradientUnits="userSpaceOnUse">
              <stop stopColor={`var(--logo-${color}-1)`} />
              <stop offset="0.5" stopColor={`var(--logo-${color}-2)`} />
              <stop offset="1" stopColor={`var(--logo-${color}-3)`} />
            </linearGradient>
            <linearGradient id={`${id}${i}s`}>
              <stop stopColor={`var(--logo-${color}-shade)`} stopOpacity="0.32" />
              <stop offset="0.6" stopColor={`var(--logo-${color}-shade)`} stopOpacity="0" />
            </linearGradient>
            <path d={d} stroke={fill} strokeWidth="28" />
            {stems.map((x) => (
              <Fragment key={x}>
                <rect x={x} y={top} width="28" height={116 - top} rx="6" fill={fill} />
                {top === 4 && <rect x={x} y={top} width="28" height={116 - top} rx="6" fill={`url(#${id}${i}s)`} />}
              </Fragment>
            ))}
            {leaf && (
              <>
                <path d="M12 88C-8 50 14 8 62 8C36 20 14 44 12 88Z" fill="var(--logo-green-2)" />
                <path d="M44 20C46-12 80-34 134-38C126-2 94 22 44 20Z" fill={`url(#${id}leaf)`} />
                <path d="M50 16C72 4 96-12 118-28" stroke="var(--logo-green-shade)" strokeOpacity="0.45" strokeWidth="3" />
                <linearGradient id={`${id}leaf`} x1="0" y1="1" x2="1" y2="0">
                  <stop stopColor="var(--logo-green-3)" />
                  <stop offset="1" stopColor="var(--logo-green-1)" />
                </linearGradient>
              </>
            )}
          </svg>
        )
      })}
    </span>
  )
}

/** Trạng thái của thanh menu theo chỗ đang cuộn. path: đổi trang thì tính lại. */
export function useMenuBar(path: string) {
  const bar = useRef<HTMLElement>(null)
  const [compact, setCompact] = useState(false)
  const [merged, setMerged] = useState(false)
  useLayoutEffect(() => {
    let last = 0
    const update = () => {
      // Lăn chuột xuống một nấc thì logo chỉ còn chữ F, lăn lên một nấc hoặc về đầu trang thì hiện đủ chữ. Dưới 4px coi như chưa cuộn.
      const y = Math.max(0, Math.min(window.scrollY, document.documentElement.scrollHeight - window.innerHeight))
      if (y <= 4) setCompact(false)
      else if (Math.abs(y - last) > 4) setCompact(y > last)
      if (y <= 4 || Math.abs(y - last) > 4) last = y
      // Ảnh mở đầu trang có đang nằm sau thanh menu không.
      const top = bar.current?.getBoundingClientRect()
      const photo = document.querySelector("[data-under-bar]")?.getBoundingClientRect()
      setMerged(!!top && !!photo && photo.top <= top.top + 1 && photo.bottom > top.bottom)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    // Trang tải xong dữ liệu mới có ảnh mở đầu.
    const size = new ResizeObserver(update)
    size.observe(document.body)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
      size.disconnect()
    }
  }, [path])
  return { bar, compact, merged }
}
