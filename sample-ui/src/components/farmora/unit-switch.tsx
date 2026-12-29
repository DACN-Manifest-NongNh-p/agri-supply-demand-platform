import { ChevronDown, Scale } from "lucide-react"
import { formatDate, formatNumber } from "@/lib/format"
import { CURRENCIES, RATE_DATE, setUnits, useUnits, WEIGHTS } from "@/lib/units"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

/** Chọn đơn vị để so sánh. Đặt cạnh bảng hoặc danh sách; mọi bảng và thẻ hàng cùng đổi theo. */
export function UnitSwitch() {
  const { weight, currency, unit } = useUnits()
  const choices = [
    { label: "Khối lượng", value: weight.code, items: WEIGHTS.map((item) => [item.code, item.label]), onChange: (code: string) => setUnits({ weight: code }) },
    { label: "Tiền", value: currency.code, items: CURRENCIES.map((item) => [item.code, item.symbol]), onChange: (code: string) => setUnits({ currency: code }) },
  ]
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" aria-label={`Đơn vị hiển thị: ${weight.label}, ${unit.price}`}><Scale /> Đơn vị: {unit.price} <ChevronDown /></Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-80 flex-col gap-3">
        <p className="font-semibold">Đơn vị hiển thị</p>
        {choices.map(({ label, value, items, onChange }) => (
          <div key={label} className="grid grid-cols-[6rem_1fr] items-center">
            <span className="text-muted-foreground">{label}</span>
            <ToggleGroup type="single" variant="outline" size="sm" aria-label={label} value={value} onValueChange={(next) => next && onChange(next)}>
              {items.map(([code, text]) => <ToggleGroupItem key={code} value={code} className="min-w-14 data-[state=on]:border-primary data-[state=on]:bg-accent">{text}</ToggleGroupItem>)}
            </ToggleGroup>
          </div>
        ))}
        <p className="border-t pt-3 text-sm text-muted-foreground">
          {currency.code === "VND" ? "Đổi đơn vị chỉ thay cách xem. Giá gốc người bán khai vẫn ghi bên dưới." : `1 ${currency.symbol} = ${formatNumber(currency.vnd)} ₫, tỷ giá tham khảo ngày ${formatDate(RATE_DATE)}. Đơn hàng luôn chốt bằng ₫.`}
        </p>
      </PopoverContent>
    </Popover>
  )
}
