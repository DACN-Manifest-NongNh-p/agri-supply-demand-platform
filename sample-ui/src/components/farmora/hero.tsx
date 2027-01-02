import type { ReactNode } from "react"
import { Sprig } from "./crop-art"
import { TwoTone } from "./page-header"

/**
 * Khối mở đầu của trang tổng quan: ảnh vườn phủ xanh tràn ngang, bắt đầu từ sau thanh menu kính.
 * Tiêu đề nói việc quan trọng nhất hôm nay. Children (thường là ProcessBar) nhô lên trên khối này,
 * nên người dùng thấy ngay số liệu và chức năng, không phải cuộn qua một tấm ảnh.
 */
export function Hero({ title, accent, lead, actions, photo, position = "50% 50%", children }: { title: string; /** Phần cuối tiêu đề, hiện bằng màu vàng. */ accent?: string; lead: ReactNode; actions?: ReactNode; photo?: string; /** Phần ảnh cần giữ, theo object-position. */ position?: string; children: ReactNode }) {
  return (
    <>
      <section data-under-bar className="band full relative -mt-14 overflow-hidden pt-14 pb-20">
        {photo && (
          <div aria-hidden className="absolute inset-0">
            <img src={photo} alt="" className="size-full object-cover" style={{ objectPosition: position }} />
            <span className="absolute inset-0 bg-background/45" />
            <span className="absolute inset-0 bg-linear-to-r from-background via-background/75 to-transparent" />
          </div>
        )}
        {!photo && <Sprig className="absolute -right-4 -bottom-6 size-56 text-secondary max-md:hidden" />}
        <div className="page-grid relative">
          <div className="py-7 md:max-w-2/3 md:py-9">
            <h1 className="title text-3xl md:text-4xl"><TwoTone text={title} accent={accent} /></h1>
            <p className="mt-2 max-w-xl">{lead}</p>
            {actions && <div className="mt-5 flex flex-wrap gap-2 max-sm:*:flex-1">{actions}</div>}
          </div>
        </div>
      </section>
      <div className="relative z-10 -mt-20 mb-7">{children}</div>
    </>
  )
}
