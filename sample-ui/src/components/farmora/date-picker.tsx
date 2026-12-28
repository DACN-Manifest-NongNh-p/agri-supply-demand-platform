import { useState } from "react"
import { CalendarDays } from "lucide-react"
import { vi } from "react-day-picker/locale"
import type { DateRange, Matcher } from "react-day-picker"
import { cn } from "@/lib/utils"
import { formatDate } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

type Control = { id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string; disabled?: Matcher }

export function DatePicker({ value, onChange, placeholder = "Chọn ngày", disabled, ...control }: Control & { value?: Date; onChange: (value?: Date) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <DateTrigger {...control} text={value && formatDate(value)} placeholder={placeholder} />
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar
          mode="single"
          locale={vi}
          disabled={disabled}
          selected={value}
          defaultMonth={value}
          onSelect={(next) => {
            onChange(next)
            setOpen(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}

/** "presets" là các khoảng hay dùng, bấm một lần là xong. */
export function DateRangePicker({ value, onChange, placeholder = "Chọn khoảng ngày", disabled, presets, ...control }: Control & { value?: DateRange; onChange: (value?: DateRange) => void; placeholder?: string; presets?: { label: string; range: DateRange }[] }) {
  const [open, setOpen] = useState(false)
  const text = value?.from && (value.to ? value.to.getTime() === value.from.getTime() ? formatDate(value.from) : `${formatDate(value.from)} – ${formatDate(value.to)}` : `Từ ${formatDate(value.from)}`)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <DateTrigger {...control} text={text} placeholder={placeholder} />
      <PopoverContent align="start" className="w-auto p-0">
        <Calendar mode="range" locale={vi} disabled={disabled} selected={value} defaultMonth={value?.from} onSelect={onChange} />
        {presets && (
          <div className="flex flex-wrap gap-2 border-t p-3">
            {presets.map((preset) => (
              <Button key={preset.label} type="button" variant="outline" size="sm" onClick={() => { onChange(preset.range); setOpen(false) }}>{preset.label}</Button>
            ))}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

function DateTrigger({ text, placeholder, ...control }: Omit<Control, "disabled"> & { text?: string; placeholder: string }) {
  return (
    <PopoverTrigger asChild>
      <Button {...control} type="button" variant="outline" className="w-full justify-between rounded-lg border-input px-3 font-normal hover:bg-card">
        <span className={cn("truncate", !text && "text-muted-foreground")}>{text ?? placeholder}</span>
        <CalendarDays className="text-muted-foreground" />
      </Button>
    </PopoverTrigger>
  )
}
