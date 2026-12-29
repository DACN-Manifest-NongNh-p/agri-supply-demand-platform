import { Award, CalendarDays, MapPin, Package, Scale, Store, Truck, type LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import { formatDate, formatDay } from "@/lib/format"
import { packText, unitOf, weightBoth } from "@/lib/units"
import { deliveryText } from "@/lib/time"
import type { Lot } from "@/sample/data"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Block } from "./business"
import { DetailList } from "./display"
import { PhotoGallery } from "./photo-gallery"
import { StatusIcon } from "./status-badge"
import { IdentityIcon, OriginIcon } from "./trust-labels"

/**
 * Hộp thoại sản phẩm, cao vừa đủ nội dung: ảnh bên trái, điều kiện chào bán ở giữa, đặt mua và người bán bên phải.
 * Mỗi biểu tượng đứng cạnh đúng thứ nó nói tới: trạng thái cạnh tên hàng, xác minh cạnh tên người bán, nguồn gốc cạnh tên vườn.
 */
export function ProductDialog({ lot, today, trigger, order, open, onOpenChange }: { lot: Lot; today: string; trigger: ReactNode; /** Giá, khối lượng và nút đặt mua. */ order: ReactNode; open?: boolean; onOpenChange?: (open: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          ;(event.currentTarget as HTMLElement).focus()
        }}
        className="flex max-h-[calc(100dvh-3rem)] flex-col gap-0 overflow-hidden p-0 max-sm:h-dvh max-sm:max-h-none max-sm:max-w-none max-sm:rounded-none sm:max-w-[min(calc(100%-3rem),46rem)] xl:max-w-[76rem]"
      >
        <header className="border-b py-3 pr-14 pl-5">
          <div className="flex items-center gap-2.5">
            <DialogTitle className="title text-2xl font-normal">{lot.product}</DialogTitle>
            <StatusIcon group="lot" code={lot.status} />
          </div>
          <DialogDescription>Mã {lot.code}</DialogDescription>
        </header>
        <div className="grid min-h-0 items-start gap-5 overflow-y-auto p-5 md:grid-cols-[18rem_minmax(0,1fr)] md:grid-rows-[auto_1fr] xl:grid-cols-[20rem_minmax(0,1fr)_19rem]">
          <PhotoGallery name={lot.product} photos={lot.photos} className="min-w-0 md:row-span-2" />
          <section aria-label="Đặt mua" className="leaf rounded-xl p-4 xl:col-start-3">{order}</section>
          <section aria-label="Người bán" className="flex flex-col gap-3 rounded-xl border p-4 xl:col-start-3">
            <div className="flex items-center gap-3">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-primary"><Store className="size-5" /></span>
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">Người bán</p>
                <p className="flex items-center gap-2 font-semibold">{lot.seller} <IdentityIcon /></p>
              </div>
            </div>
            <DetailList columns={1} items={[["Vườn trồng", <span className="inline-flex items-center gap-2">{lot.province} <OriginIcon origin={lot.origin} /></span>], ["Đơn hàng", "14 hoàn tất, 1 có sự cố"]]} />
          </section>
          <div className="flex flex-col gap-5 md:col-span-2 xl:col-span-1 xl:col-start-2 xl:row-span-2 xl:row-start-1">
            <Block title="Điều kiện chào bán">
              <dl className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <Fact icon={Award} label="Phẩm cấp">{lot.grade}</Fact>
                <Fact icon={Package} label="Đóng gói">{packText(lot.pack)}</Fact>
                <Fact icon={CalendarDays} label="Giao trong khoảng">{formatDay(lot.from)} – {formatDate(lot.to)}</Fact>
                <Fact icon={Truck} label="Tình trạng giao">{deliveryText(lot.from, lot.to, today).text}</Fact>
                <Fact icon={MapPin} label="Nơi giao">{lot.province}</Fact>
                <Fact icon={Scale} label="Đặt tối thiểu">{weightBoth(lot.min, unitOf(lot))}</Fact>
              </dl>
            </Block>
            <Block title="Sau khi bạn đặt mua">
              <ol className="flex list-decimal flex-col gap-1 pl-5">{AFTER_ORDER.map((step) => <li key={step}>{step}</li>)}</ol>
            </Block>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export const AFTER_ORDER = ["Người bán xác nhận trong 24 giờ thì đơn được chốt.", "Người bán giao hàng, bạn kiểm và xác nhận đã nhận.", "Bạn chuyển khoản trực tiếp cho người bán trong 2 ngày."]

function Fact({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg bg-muted px-2.5 py-3">
      <Icon aria-hidden className="size-5 shrink-0 text-primary" />
      <div>
        <dt className="text-sm text-muted-foreground">{label}</dt>
        <dd className="tabular font-medium">{children}</dd>
      </div>
    </div>
  )
}
