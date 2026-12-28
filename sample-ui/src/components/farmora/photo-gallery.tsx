import { ChevronLeft, ChevronRight } from "lucide-react"
import { useRef, useState, type PointerEvent } from "react"
import { cn } from "@/lib/utils"
import type { Photo } from "@/sample/data"
import { LotPicture } from "./lot-card"

/**
 * Ảnh sản phẩm kiểu sàn thương mại: vuốt hoặc kéo chuột để lật, có mũi tên và hàng ảnh nhỏ.
 * Hình minh họa của loại quả luôn đứng đầu. Chỉ có một hình thì không hiện nút nào.
 */
export function PhotoGallery({ name, photos = [], className }: { name: string; photos?: Photo[]; className?: string }) {
  const track = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; left: number; index: number } | null>(null)
  const [index, setIndex] = useState(0)
  const slides: (Photo | undefined)[] = [undefined, ...photos]
  const many = slides.length > 1

  const go = (next: number) => {
    const box = track.current!
    box.scrollTo({ left: Math.min(slides.length - 1, Math.max(0, next)) * box.clientWidth, behavior: "smooth" })
  }
  // Cảm ứng đã có vuốt sẵn của trình duyệt, ở đây chỉ thêm kéo bằng chuột.
  const start = (event: PointerEvent<HTMLDivElement>) => {
    if (!many || event.pointerType !== "mouse" || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.style.scrollSnapType = "none"
    drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft, index }
  }
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current) event.currentTarget.scrollLeft = drag.current.left - (event.clientX - drag.current.x)
  }
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    const box = event.currentTarget
    const moved = drag.current.x - event.clientX
    go(drag.current.index + (Math.abs(moved) > 40 ? Math.sign(moved) : 0))
    drag.current = null
    // Bật lại điểm dừng sau khi trượt xong, bật sớm thì ảnh bị giật.
    setTimeout(() => {
      if (!drag.current) box.style.scrollSnapType = ""
    }, 500)
  }

  return (
    <div role="group" aria-label={`Ảnh ${name}`} className={className}>
      <div className="relative">
        <div
          ref={track}
          tabIndex={many ? 0 : undefined}
          onScroll={(event) => setIndex(Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth))}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          className={cn("flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50", many && "cursor-grab select-none active:cursor-grabbing")}
        >
          {slides.map((photo, at) => (
            <div key={at} className="aspect-square w-full shrink-0 snap-center max-sm:aspect-4/3">
              <Slide name={name} photo={photo} />
            </div>
          ))}
        </div>
        {many && (
          <>
            <Arrow label="Ảnh trước" side="left-2" disabled={index === 0} onClick={() => go(index - 1)} icon={ChevronLeft} />
            <Arrow label="Ảnh sau" side="right-2" disabled={index === slides.length - 1} onClick={() => go(index + 1)} icon={ChevronRight} />
            <span role="status" aria-label={`Ảnh ${index + 1} trên ${slides.length}`} className="tabular pointer-events-none absolute right-2 bottom-2 rounded-md bg-black/60 px-2 py-0.5 text-xs font-medium text-white">{index + 1}/{slides.length}</span>
          </>
        )}
      </div>
      {many && (
        <div className="mt-2 flex gap-2 overflow-x-auto p-0.5">
          {slides.map((photo, at) => (
            <button key={at} type="button" aria-label={`Xem ảnh ${at + 1}`} aria-current={at === index} onClick={() => go(at)} className={cn("size-14 shrink-0 overflow-hidden rounded-md opacity-70 ring-1 ring-border outline-none hover:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/50", at === index && "opacity-100 ring-2 ring-primary")}>
              <Slide name={name} photo={photo} small />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Slide({ name, photo, small }: { name: string; photo?: Photo; small?: boolean }) {
  if (!photo) return <LotPicture whole name={name} className="size-full" />
  return <img src={photo.src} alt={small ? "" : photo.alt} draggable={false} className="size-full object-cover" />
}

function Arrow({ label, side, disabled, onClick, icon: Icon }: { label: string; side: string; disabled: boolean; onClick: () => void; icon: typeof ChevronLeft }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className={cn("absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-card/90 text-foreground shadow-sm outline-none hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-0", side)}>
      <Icon className="size-5" />
    </button>
  )
}
