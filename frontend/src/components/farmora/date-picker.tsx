import { useState } from "react"
import { CalendarDays } from "lucide-react"
import { enGB, vi } from "react-day-picker/locale"
import type { DateRange, Matcher } from "react-day-picker"
import { cn } from "@/lib/utils"
import { formatCalendarDate } from "@/lib/format"
import { language, t } from "@/i18n"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

type Control = { id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string; disabled?: Matcher }

const calendarLocale = () => (language === "vi" ? vi : enGB)

export function DatePicker({ value, onChange, placeholder = t("controls.chooseDate"), disabled, ...control }: Control & { value?: Date; onChange: (value?: Date) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <DateTrigger {...control} text={value && formatCalendarDate(value)} placeholder={placeholder} />
      <PopoverContent align="start" className="z-101 w-auto p-0">
        <Calendar
          mode="single"
          locale={calendarLocale()}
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

export function DateRangePicker({ value, onChange, placeholder = t("controls.chooseDateRange"), disabled, ...control }: Control & { value?: DateRange; onChange: (value?: DateRange) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false)
  const text =
    value?.from &&
    (!value.to ? t("controls.fromDate", { date: formatCalendarDate(value.from) }) : value.to.getTime() === value.from.getTime() ? formatCalendarDate(value.from) : `${formatCalendarDate(value.from)} – ${formatCalendarDate(value.to)}`)
  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <DateTrigger {...control} text={text} placeholder={placeholder} />
      <PopoverContent align="start" className="z-101 w-auto p-0">
        <Calendar mode="range" locale={calendarLocale()} disabled={disabled} selected={value} defaultMonth={value?.from} onSelect={onChange} />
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
