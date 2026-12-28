import type { ReactNode } from "react"

/**
 * Khối mở đầu của trang tổng quan: nền rừng tràn ngang, nối liền với thanh menu.
 * Tiêu đề nói việc quan trọng nhất hôm nay. Children (thường là ProcessBar) nhô lên trên khối này,
 * nên người dùng thấy ngay số liệu và chức năng, không phải cuộn qua một tấm ảnh.
 */
export function Hero({ title, lead, actions, photo, position = "50% 50%", children }: { title: ReactNode; lead: ReactNode; actions?: ReactNode; photo?: string; /** Phần ảnh cần giữ, theo object-position. */ position?: string; children: ReactNode }) {
  return (
    <>
      <section className="band full relative overflow-hidden pb-20">
        {photo && (
          <div aria-hidden className="absolute inset-y-0 right-0 w-1/2 max-md:hidden">
            <img src={photo} alt="" className="size-full object-cover" style={{ objectPosition: position }} />
            <span className="absolute inset-0 bg-linear-to-r from-background via-background/50 to-transparent" />
          </div>
        )}
        <div className="page-grid relative">
          <div className="py-7 md:max-w-1/2 md:py-9">
            <h1 className="text-4xl font-bold">{title}</h1>
            <p className="mt-2 text-muted-foreground">{lead}</p>
            {actions && <div className="mt-5 flex flex-wrap gap-2 max-sm:*:flex-1">{actions}</div>}
          </div>
        </div>
      </section>
      <div className="relative z-10 -mt-20 mb-5">{children}</div>
    </>
  )
}
