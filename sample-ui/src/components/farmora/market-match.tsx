import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useUnits } from "@/lib/units"
import { TermsCompare, type Term } from "./business"
import { CropArt, cropOf, cropTint } from "./crop-art"

type Side = { role: string; who: string; value: string; note: string }

/** Cặp đôi yêu cầu và nguồn hàng, ghép nhau tại quả ở giữa, rồi đối chiếu từng điều kiện ngay bên dưới. */
export function MatchPair({ product, need, have, terms, actions }: { product: string; need: Side; have: Side; terms: Term[]; actions: ReactNode }) {
  const crop = cropOf(product)
  const side = (data: Side, end?: boolean) => (
    <div className={cn("min-w-0 flex-1 p-4", end ? "bg-secondary text-right max-sm:pl-8 sm:pl-14" : "max-sm:pr-8 sm:pr-14")} style={end ? undefined : cropTint(crop)}>
      <p className="text-sm">{data.role}</p>
      <p className="font-heading text-3xl whitespace-nowrap">{data.value}</p>
      <p className="font-medium">{data.who}</p>
      <p className="text-sm">{data.note}</p>
    </div>
  )
  return (
    <div className="flex flex-col gap-4">
      <div className="relative flex overflow-hidden rounded-xl">
        {side(need)}
        {side(have, true)}
        <span className="absolute top-1/2 left-1/2 grid size-14 -translate-1/2 place-items-center rounded-full bg-card sm:size-20">
          <CropArt crop={crop} className="size-11 sm:size-16" />
        </span>
      </div>
      <TermsCompare needLabel={need.role} haveLabel={have.role} terms={terms} />
      <div className="flex flex-wrap gap-2 max-sm:*:flex-1">{actions}</div>
    </div>
  )
}

/** Trục giá: các báo giá nằm đúng vị trí của chúng, vạch cuối là giá tối đa người mua đặt ra. */
export function PriceAxis({ offers, max, winner }: { offers: { id: string; seller: string; price: number; kg: number }[]; max: number; winner?: string }) {
  const units = useUnits()
  const priceText = (price: number) => units.text("price", price)
  const low = Math.min(...offers.map((offer) => offer.price))
  const span = Math.max(max - low, 1)
  const place = (price: number) => 12 + ((price - low) / span) * 78
  return (
    <figure aria-label={`${offers.length} báo giá: ${offers.map((offer) => `${offer.seller} ${priceText(offer.price)}`).join(", ")}. Giá tối đa ${priceText(max)}`}>
      <div aria-hidden className="relative h-24">
        <span className="absolute inset-x-0 top-9 h-2.5 rounded-full bg-secondary" />
        <span className="absolute top-9 right-0 h-2.5 rounded-r-full bg-destructive-soft" style={{ left: `${place(max)}%` }} />
        <span className="absolute top-6 h-8 w-0.5 bg-foreground" style={{ left: `${place(max)}%` }} />
        <span className="absolute top-16 text-xs whitespace-nowrap text-muted-foreground max-sm:-translate-x-1/2 max-sm:text-center" style={{ left: `${place(max)}%` }}>Tối đa<br />{priceText(max)}</span>
        {offers.map((offer) => {
          const chosen = winner ? winner === offer.id : offer.price === low
          return (
            <span key={offer.id} className={cn("absolute top-0 flex w-28 -translate-x-1/2 flex-col items-center text-center", winner && !chosen && "opacity-40")} style={{ left: `${place(offer.price)}%` }}>
              <span className="font-heading text-lg whitespace-nowrap">{units.number("price", offer.price)}</span>
              <span className={cn("mt-1.5 size-6 rounded-full border-4 border-card shadow-sm", chosen ? "bg-primary ring-2 ring-lime" : "bg-bar")} />
              <span className={"mt-1.5 text-xs max-sm:hidden"}>{offer.seller}</span>
            </span>
          )
        })}
      </div>
    </figure>
  )
}
