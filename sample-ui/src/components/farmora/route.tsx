import { Truck } from "lucide-react"

/** Đường đi của chuyến hàng: đoạn đã chạy liền nét, đoạn còn lại nét đứt. */
export function Route({ from, to, percent }: { from: string; to: string; percent: number }) {
  return (
    <div role="img" aria-label={`Từ ${from} tới ${to}, đã đi ${percent}% quãng đường`}>
      <div className="relative h-8">
        <span className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t-2 border-dashed border-input" />
        <span className="absolute top-1/2 left-0 h-1 -translate-y-1/2 rounded-4xl bg-primary" style={{ width: `${percent}%` }} />
        <span className="absolute top-0 grid size-8 -translate-x-1/2 place-items-center rounded-full bg-primary text-primary-foreground" style={{ left: `${Math.min(94, Math.max(6, percent))}%` }}><Truck className="size-4" /></span>
      </div>
      <div className="mt-1 flex justify-between gap-3 text-sm text-muted-foreground"><span>{from}</span><span>{to}</span></div>
    </div>
  )
}
