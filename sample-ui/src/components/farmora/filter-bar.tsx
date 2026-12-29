import { useState, type ReactNode } from "react"
import type { DateRange } from "react-day-picker"
import { Search, SlidersHorizontal, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatDate, plain } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { DateRangePicker } from "./date-picker"

const ALL = "all"
/** Nhiều tiêu chí hơn mức này thì trang chỉ giữ lại vài tiêu chí đầu, đủ bộ nằm trong hộp thoại. */
const MAX_ON_PAGE = 3
const KEPT_ON_PAGE = 2
/** Trong hộp thoại, tiêu chí ít lựa chọn thì bày sẵn ra, nhiều lựa chọn thì dùng ô chọn. */
const MAX_CHOICES = 4

/**
 * Một tiêu chí lọc. Xếp tiêu chí hay dùng lên đầu. "group" là tên nhóm trong hộp thoại bộ lọc.
 * Tiêu chí theo ngày khai "date" trả về ngày đầu và ngày cuối của dòng, "options" là các khoảng chọn nhanh.
 */
export type Filter<Row> = { key: string; label: string; group?: string } & (
  | { date?: undefined; options: (Choice & { test: (row: Row) => boolean })[] }
  | { date: (row: Row) => [from: string, to: string] | undefined; options: Choice[] }
)
type Choice = { value: string; label: string }
type Field = { key: string; label: string; group?: string; dated: boolean; options: Choice[] }
type Values = Record<string, string>

/** Tạo lựa chọn từ chính dữ liệu, để không có lựa chọn nào cho kết quả trống. */
export const optionsOf = <Row,>(rows: Row[], read: (row: Row) => string) =>
  [...new Set(rows.map(read))].sort((a, b) => a.localeCompare(b, "vi")).map((value) => ({ value, label: value, test: (row: Row) => read(row) === value }))

// Khoảng ngày được giữ dưới dạng "2026-12-28/2027-01-04", theo giờ của người dùng.
const toDay = (date: Date) => date.toLocaleDateString("sv-SE")
const fromDay = (day: string) => new Date(`${day}T00:00`)
const toRange = (value?: string): DateRange | undefined => {
  if (!value) return undefined
  const [from, to] = value.split("/")
  return { from: fromDay(from), to: to ? fromDay(to) : undefined }
}
const fromRange = (range?: DateRange) => (range?.from ? `${toDay(range.from)}/${range.to ? toDay(range.to) : ""}` : "")

/** Khoảng chọn nhanh, từ hôm nay đến hết số ngày tới. */
export function nextDays(today: string, days: number, label: string): Choice {
  const to = fromDay(today)
  to.setDate(to.getDate() + days)
  return { value: `${today}/${toDay(to)}`, label }
}

function matches<Row>(filter: Filter<Row>, value: string | undefined, row: Row) {
  if (!value) return true
  if (!filter.date) return !!filter.options.find((option) => option.value === value)?.test(row)
  const span = filter.date(row)
  const [from, to] = value.split("/")
  return !!span && span[1].slice(0, 10) >= from && (!to || span[0].slice(0, 10) <= to)
}

function nameOf(filter: Field, value?: string) {
  const range = filter.dated ? toRange(value) : undefined
  if (!range?.from) return filter.options.find((option) => option.value === value)?.label
  if (!range.to) return `từ ${formatDate(range.from)}`
  return range.from.getTime() === range.to.getTime() ? formatDate(range.from) : `${formatDate(range.from)} – ${formatDate(range.to)}`
}

/** Tìm và lọc trên danh sách. Trả về các dòng còn lại và mọi thứ FilterBar cần. */
export function useFilters<Row>(rows: Row[], text: (row: Row) => string, filters: Filter<Row>[]) {
  const [search, setSearch] = useState("")
  const [values, setValues] = useState<Values>({})
  const shown = rows.filter((row) => plain(text(row)).includes(plain(search.trim())) && filters.every((filter) => matches(filter, values[filter.key], row)))
  return {
    rows: shown,
    bar: {
      search,
      onSearch: setSearch,
      values,
      onValues: setValues,
      onClear: () => {
        setSearch("")
        setValues({})
      },
      shown: shown.length,
      total: rows.length,
      filters: filters.map(({ key, label, group, date, options }): Field => ({ key, label, group, dated: !!date, options })),
    },
  }
}

type Bar = ReturnType<typeof useFilters<unknown>>["bar"]

/** Thanh lọc: ô tìm, các tiêu chí có nhãn, nút mở hộp thoại khi có nhiều tiêu chí, rồi dòng cho biết đang xem gì. */
export function FilterBar({ placeholder, noun, search, onSearch, values, onValues, onClear, shown, total, filters, tools }: Bar & { placeholder: string; noun: string; /** Nút cho cả danh sách, ví dụ chọn đơn vị hiển thị. */ tools?: ReactNode }) {
  const many = filters.length > MAX_ON_PAGE
  const change = (key: string, value: string) => onValues({ ...values, [key]: value })
  const active = filters.flatMap((filter) => {
    const name = nameOf(filter, values[filter.key])
    return name ? [{ key: filter.key, label: `${filter.label}: ${name}` }] : []
  })

  return (
    <div className="mb-3">
      <div className="flex items-end gap-3">
        <div className="flex flex-1 flex-col gap-1 md:min-w-52 md:max-w-72">
          <Label htmlFor="tim-kiem" className="text-sm font-medium max-md:sr-only">Tìm kiếm</Label>
          <SearchInput id="tim-kiem" placeholder={placeholder} value={search} onChange={onSearch} />
        </div>
        {(many ? filters.slice(0, KEPT_ON_PAGE) : filters).map((filter) => (
          <div key={filter.key} className={cn("flex flex-col gap-1 max-md:hidden md:w-36", filter.dated ? "lg:w-60" : "xl:w-44")}>
            <Label htmlFor={`loc-${filter.key}`} className="text-sm font-medium">{filter.label}</Label>
            {filter.dated ? <DateField id={`loc-${filter.key}`} filter={filter} value={values[filter.key]} onChange={(value) => change(filter.key, value)} presets /> : <ChoiceField id={`loc-${filter.key}`} filter={filter} value={values[filter.key]} onChange={(value) => change(filter.key, value)} />}
          </div>
        ))}
        {filters.length > 0 && (
          <FilterDialog
            className={many ? undefined : "md:hidden"}
            count={active.length}
            placeholder={placeholder}
            filters={filters}
            search={search}
            values={values}
            onApply={(nextSearch, nextValues) => {
              onSearch(nextSearch)
              onValues(nextValues)
            }}
          />
        )}
      </div>
      <div className="mt-3 flex min-h-control-sm flex-wrap items-center gap-2">
        <span role="status" className="text-sm text-muted-foreground">Hiển thị <b className="font-semibold text-foreground">{shown}</b> trên {total} {noun}</span>
        {active.map((chip) => (
          <Button key={chip.key} variant="secondary" size="sm" onClick={() => change(chip.key, "")} aria-label={`Bỏ lọc ${chip.label}`}>{chip.label} <X /></Button>
        ))}
        {(active.length > 0 || search) && <Button variant="link" size="sm" className="px-1" onClick={onClear}>Xóa tất cả</Button>}
        {tools && <div className="ml-auto">{tools}</div>}
      </div>
    </div>
  )
}

function SearchInput({ value, onChange, ...props }: { id: string; placeholder: string; value: string; onChange: (value: string) => void }) {
  return (
    <InputGroup>
      <InputGroupAddon><Search /></InputGroupAddon>
      <InputGroupInput {...props} type="search" value={value} onChange={(event) => onChange(event.target.value)} />
    </InputGroup>
  )
}

type FieldProps = { id: string; filter: Field; value?: string; onChange: (value: string) => void }

function ChoiceField({ id, filter, value, onChange }: FieldProps) {
  const chosen = nameOf(filter, value)
  return (
    <Select value={value || ALL} onValueChange={(next) => onChange(next === ALL ? "" : next)}>
      <SelectTrigger id={id} className={cn("w-full", chosen && "border-primary bg-accent font-medium")}>
        <SelectValue><span className="truncate">{chosen ?? "Tất cả"}</span></SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>Tất cả</SelectItem>
        {filter.options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

function DateField({ id, filter, value, onChange, presets }: FieldProps & { presets?: boolean }) {
  return <DateRangePicker id={id} placeholder="Chọn ngày" value={toRange(value)} onChange={(range) => onChange(fromRange(range))} presets={presets ? filter.options.map((option) => ({ label: option.label, range: toRange(option.value)! })) : undefined} />
}

/** Đủ bộ tiêu chí. Lựa chọn chỉ áp dụng khi bấm "Lọc", đóng hộp thoại thì giữ nguyên danh sách cũ. */
function FilterDialog({ className, count, placeholder, filters, onApply, ...applied }: { className?: string; count: number; placeholder: string; filters: Field[]; search: string; values: Values; onApply: (search: string, values: Values) => void }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [values, setValues] = useState<Values>({})
  const groups = [...new Set(filters.map((filter) => filter.group))]
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        setSearch(applied.search)
        setValues(applied.values)
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" title="Bộ lọc" aria-label={count ? `Bộ lọc, đang dùng ${count} tiêu chí` : "Bộ lọc"} className={cn("relative shrink-0", count > 0 && "border-primary bg-accent", className)}>
          <SlidersHorizontal />
          {count > 0 && <span className="tabular absolute -top-1.5 -right-1.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground">{count}</span>}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl"
        onOpenAutoFocus={(event) => {
          // Trên điện thoại, không để bàn phím bật lên che mất bộ lọc.
          if (!matchMedia("(pointer: coarse)").matches) return
          event.preventDefault()
          ;(event.currentTarget as HTMLElement).focus()
        }}
      >
        <form
          className="contents"
          onSubmit={(event) => {
            event.preventDefault()
            onApply(search, values)
            setOpen(false)
          }}
        >
          <DialogHeader>
            <DialogTitle>Bộ lọc</DialogTitle>
            <DialogDescription>Chọn các tiêu chí cần thiết rồi bấm Lọc.</DialogDescription>
          </DialogHeader>
          <div className="-mx-6 flex flex-col gap-5 overflow-y-auto px-6 py-1">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="hop-loc-tim-kiem" className="text-sm font-medium">Tìm kiếm</Label>
              <SearchInput id="hop-loc-tim-kiem" placeholder={placeholder} value={search} onChange={setSearch} />
            </div>
            {groups.map((group) => (
              <section key={group ?? ""} aria-label={group} className="flex flex-col gap-4 border-t pt-5">
                {group && <h3 className="font-semibold">{group}</h3>}
                {filters.filter((filter) => filter.group === group).map((filter) => {
                  const id = `hop-loc-${filter.key}`
                  const value = values[filter.key]
                  const change = (next: string) => setValues((now) => ({ ...now, [filter.key]: next }))
                  const few = filter.dated || filter.options.length <= MAX_CHOICES
                  return (
                    <div key={filter.key} className="grid gap-1.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
                      <Label htmlFor={few && !filter.dated ? undefined : id} id={`${id}-nhan`} className="text-sm font-medium text-muted-foreground sm:h-control">{filter.label}</Label>
                      <div className="flex flex-wrap gap-2">
                        {few && (
                          <ToggleGroup type="single" variant="outline" aria-labelledby={`${id}-nhan`} className="flex-wrap" value={value || ALL} onValueChange={(next) => change(next === ALL ? "" : next)}>
                            {[{ value: ALL, label: "Tất cả" }, ...filter.options].map((option) => (
                              <ToggleGroupItem key={option.value} value={option.value} className="px-3 font-normal data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:font-medium">{option.label}</ToggleGroupItem>
                            ))}
                          </ToggleGroup>
                        )}
                        {filter.dated && <div className="w-full sm:w-64"><DateField id={id} filter={filter} value={value} onChange={change} /></div>}
                        {!few && <div className="w-full sm:w-72"><ChoiceField id={id} filter={filter} value={value} onChange={change} /></div>}
                      </div>
                    </div>
                  )
                })}
              </section>
            ))}
          </div>
          <DialogFooter className="flex-row *:flex-1 sm:*:min-w-24 sm:*:flex-none">
            <Button type="button" variant="outline" disabled={!search && !Object.values(values).some(Boolean)} onClick={() => { setSearch(""); setValues({}) }}>Xóa lọc</Button>
            <Button type="submit">Lọc</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
