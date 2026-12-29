import type { ReactNode } from "react"
import { formatDay } from "@/lib/format"
import { unitOf, useUnits, weightIn } from "@/lib/units"
import { deliveryText } from "@/lib/time"
import type { Lot } from "@/sample/data"
import { CropArt, cropOf, cropTint } from "./crop-art"
import { DetailList, QuantityMeter } from "./display"
import { OriginIcon } from "./trust-labels"

/** Ảnh hàng thật nếu có, không thì hình lát cắt của đúng loại quả đó. */
export function LotPicture({ name, image, className, whole, children }: { name: string; image?: string; className?: string; /** Hiện trọn quả ở giữa khung. */ whole?: boolean; children?: ReactNode }) {
  const crop = cropOf(name)
  return (
    <div className={`relative overflow-hidden ${className ?? ""}`} style={cropTint(crop, 24)}>
      {image ? <img src={image} alt={`Ảnh hàng: ${name}`} className="size-full object-cover" /> : <CropArt crop={crop} className={whole ? "absolute inset-0 m-auto h-4/5 w-4/5" : "absolute -right-3 -bottom-6 h-[125%] w-auto"} />}
      {children}
    </div>
  )
}

/** Thẻ hàng trên chợ: đủ mọi điều kiện cần để quyết định, và nút thao tác ở chân thẻ. */
export function LotCard({ lot, today, actions }: { lot: Lot; today: string; actions: ReactNode }) {
  const units = useUnits()
  const original = units.original("price", lot.price, unitOf(lot))
  const declared = unitOf(lot)
  return (
    <article className="flex flex-col overflow-hidden rounded-xl bg-card ring-1 ring-border">
      <LotPicture name={lot.product} className="flex h-28 flex-col justify-between p-4 pr-28">
        <span className="w-fit rounded-full bg-card/80 px-2.5 py-0.5 text-xs font-semibold text-foreground">{lot.grade}</span>
        <div className="whitespace-nowrap">
          <p className="font-heading text-3xl leading-none">{units.number("price", lot.price)} <span className="font-sans text-sm font-semibold">{units.unit.price}</span></p>
          {original && <p className="mt-1 text-sm">{original}{lot.unit === "pack" && ` ${lot.pack!.kg} kg`}</p>}
        </div>
      </LotPicture>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3 className="text-lg font-semibold">{lot.product}</h3>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">{lot.seller}, {lot.province} <OriginIcon origin={lot.origin} /></p>
        </div>
        <QuantityMeter compare sold={lot.sold} total={lot.total} />
        <DetailList columns={1} items={[["Giao trong khoảng", `${formatDay(lot.from)} – ${formatDay(lot.to)}`], ["Tình trạng giao", deliveryText(lot.from, lot.to, today).text], ["Đặt tối thiểu", `${units.text("weight", lot.min)}${declared.code === "pack" ? ` (${weightIn(lot.min, declared)})` : ""}`]]} />
        <div className="mt-auto flex gap-2 border-t pt-3 *:flex-1">{actions}</div>
      </div>
    </article>
  )
}
