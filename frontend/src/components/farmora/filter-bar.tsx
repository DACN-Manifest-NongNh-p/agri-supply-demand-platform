// Search and filters above a list, taken from sample-ui.
import { useState, type ReactNode } from "react"
import type { Bar, Field, Values } from "./use-filters"
import { Search, SlidersHorizontal, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { t } from "@/i18n"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

const ALL = "all"
/** Above this many criteria, the page keeps the first few and the dialog has them all. */
const MAX_ON_PAGE = 3
const KEPT_ON_PAGE = 2
/** In the dialog, a criterion with few choices shows them all; one with many uses a select. */
const MAX_CHOICES = 4

const nameOf = (filter: Field, value?: string) => filter.options.find((option) => option.value === value)?.label

/** The search box, the labelled criteria, a dialog button when there are many, then a line saying what is shown. */
export function FilterBar({ placeholder, noun, search, onSearch, values, onValues, onClear, shown, total, filters, tools }: Bar & { placeholder: string; noun: string; /** Controls for the whole list, such as the unit to read in. */ tools?: ReactNode }) {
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
          <Label htmlFor="tim-kiem" className="text-sm font-medium max-md:sr-only">{t("common.search")}</Label>
          <SearchInput id="tim-kiem" placeholder={placeholder} value={search} onChange={onSearch} />
        </div>
        {(many ? filters.slice(0, KEPT_ON_PAGE) : filters).map((filter) => (
          <div key={filter.key} className="flex flex-col gap-1 max-md:hidden md:w-36 xl:w-52">
            <Label htmlFor={`loc-${filter.key}`} className="text-sm font-medium">{filter.label}</Label>
            <ChoiceField id={`loc-${filter.key}`} filter={filter} value={values[filter.key]} onChange={(value) => change(filter.key, value)} />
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
        <span role="status" className="text-sm text-muted-foreground">{t("controls.shownOfTotal", { shown, total, noun })}</span>
        {active.map((chip) => (
          <Button key={chip.key} variant="secondary" size="sm" onClick={() => change(chip.key, "")} aria-label={t("controls.removeFilter", { filter: chip.label })}>{chip.label} <X /></Button>
        ))}
        {(active.length > 0 || search) && <Button variant="link" size="sm" className="px-1" onClick={onClear}>{t("controls.clearAll")}</Button>}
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
        <SelectValue><span className="truncate">{chosen ?? t("common.all")}</span></SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{t("common.all")}</SelectItem>
        {filter.options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

/** Every criterion. Choices apply only on "Filter"; closing the dialog keeps the list as it was. */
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
        <Button variant="outline" size="icon" title={t("controls.filters")} aria-label={count ? t("controls.filtersInUse", { count }) : t("controls.filters")} className={cn("relative shrink-0", count > 0 && "border-primary bg-accent", className)}>
          <SlidersHorizontal />
          {count > 0 && <span className="tabular absolute -top-1.5 -right-1.5 grid h-4.5 min-w-4.5 place-items-center rounded-full bg-primary px-1 text-xs font-semibold text-primary-foreground">{count}</span>}
        </Button>
      </DialogTrigger>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl"
        onOpenAutoFocus={(event) => {
          // On a phone, keep the keyboard from opening over the filters.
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
            <DialogTitle>{t("controls.filters")}</DialogTitle>
            <DialogDescription>{t("controls.filtersHint")}</DialogDescription>
          </DialogHeader>
          <div className="-mx-6 flex flex-col gap-5 overflow-y-auto px-6 py-1">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="hop-loc-tim-kiem" className="text-sm font-medium">{t("common.search")}</Label>
              <SearchInput id="hop-loc-tim-kiem" placeholder={placeholder} value={search} onChange={setSearch} />
            </div>
            {groups.map((group) => (
              <section key={group ?? ""} aria-label={group} className="flex flex-col gap-4 border-t pt-5">
                {group && <h3 className="font-semibold">{group}</h3>}
                {filters.filter((filter) => filter.group === group).map((filter) => {
                  const id = `hop-loc-${filter.key}`
                  const value = values[filter.key]
                  const change = (next: string) => setValues((now) => ({ ...now, [filter.key]: next }))
                  const few = filter.options.length <= MAX_CHOICES
                  return (
                    <div key={filter.key} className="grid gap-1.5 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-3">
                      <Label htmlFor={few ? undefined : id} id={`${id}-nhan`} className="text-sm font-medium text-muted-foreground sm:h-control">{filter.label}</Label>
                      <div className="flex flex-wrap gap-2">
                        {few && (
                          <ToggleGroup type="single" variant="outline" aria-labelledby={`${id}-nhan`} className="flex-wrap" value={value || ALL} onValueChange={(next) => change(next === ALL ? "" : next)}>
                            {[{ value: ALL, label: t("common.all") }, ...filter.options].map((option) => (
                              <ToggleGroupItem key={option.value} value={option.value} className="px-3 font-normal data-[state=on]:border-primary data-[state=on]:bg-accent data-[state=on]:font-medium">{option.label}</ToggleGroupItem>
                            ))}
                          </ToggleGroup>
                        )}
                        {!few && <div className="w-full sm:w-72"><ChoiceField id={id} filter={filter} value={value} onChange={change} /></div>}
                      </div>
                    </div>
                  )
                })}
              </section>
            ))}
          </div>
          <DialogFooter className="flex-row *:flex-1 sm:*:min-w-24 sm:*:flex-none">
            <Button type="button" variant="outline" disabled={!search && !Object.values(values).some(Boolean)} onClick={() => { setSearch(""); setValues({}) }}>{t("controls.clearFilters")}</Button>
            <Button type="submit">{t("controls.applyFilters")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
