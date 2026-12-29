import type { LucideIcon } from "lucide-react"
import { useState, type ReactNode } from "react"
import { cn } from "@/lib/utils"
import { statusOf, TONE_CLASS, TONE_ICON, type StatusGroup, type Tone } from "@/lib/status"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

/** Nhãn có màu, biểu tượng và chữ, cho hồ sơ, yêu cầu và đơn hàng. Sản phẩm dùng IconLabel. */
export function ToneBadge({ tone, icon, children, className }: { tone: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  const Icon = icon ?? TONE_ICON[tone]
  return (
    <Badge className={cn(TONE_CLASS[tone], className)}>
      <Icon aria-hidden />
      {children}
    </Badge>
  )
}

/** Trạng thái lấy từ từ điển chung: <StatusBadge group="lot" code="PUBLISHED" /> */
export function StatusBadge({ group, code }: { group: StatusGroup; code: string }) {
  const status = statusOf(group, code)
  return (
    <ToneBadge tone={status.tone} icon={status.icon}>
      {status.label}
    </ToneBadge>
  )
}

/** Nhãn chỉ có biểu tượng. Tên và ý nghĩa hiện khi rê chuột, chạm hoặc dùng phím Tab. */
export function IconLabel({ tone, icon, label, note }: { tone: Tone; icon?: LucideIcon; label: string; note: string }) {
  const [open, setOpen] = useState(false)
  const Icon = icon ?? TONE_ICON[tone]
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        type="button"
        aria-label={label}
        // Mặc định bấm vào thì chú thích đóng lại. Trên màn hình cảm ứng, chạm là cách duy nhất để đọc nên phải mở.
        onPointerDown={(event) => event.preventDefault()}
        onClick={(event) => {
          event.preventDefault()
          setOpen(true)
        }}
        className={cn("relative inline-grid size-6 shrink-0 cursor-help place-items-center rounded-full outline-none after:absolute after:-inset-2 focus-visible:ring-3 focus-visible:ring-ring/50", TONE_CLASS[tone])}
      >
        <Icon aria-hidden className="size-4" />
      </TooltipTrigger>
      <TooltipContent sideOffset={4} className="block">
        <b className="block font-semibold">{label}</b>
        {note}
      </TooltipContent>
    </Tooltip>
  )
}

/** Trạng thái của sản phẩm, chỉ hiện biểu tượng: <StatusIcon group="lot" code="PUBLISHED" /> */
export function StatusIcon({ group, code }: { group: StatusGroup; code: string }) {
  const { tone, icon, label, meaning } = statusOf(group, code)
  return <IconLabel tone={tone} icon={icon} label={label} note={`${meaning}.`} />
}
