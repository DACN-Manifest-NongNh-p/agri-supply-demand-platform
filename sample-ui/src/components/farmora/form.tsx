import { useId, useState, type ReactNode } from "react"
import { Check, ChevronsUpDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatNumber, plain } from "@/lib/format"
import { switchUnit, type Measure, type Unit } from "@/lib/units"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

type ControlProps = { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }

/** Nhãn + ô nhập + gợi ý + lỗi. Ô không bắt buộc ghi "(không bắt buộc)", không dùng dấu * đỏ. */
export function FormField({ label, hint, error, optional, className, children }: { label: string; hint?: string; error?: string; optional?: boolean; className?: string; children: (props: ControlProps) => ReactNode }) {
  const id = useId()
  const note = `${id}-note`
  return (
    <Field data-invalid={!!error} className={className}>
      <FieldLabel htmlFor={id} className="text-foreground">
        {label}
        {optional && <span className="font-normal text-muted-foreground">(không bắt buộc)</span>}
      </FieldLabel>
      {children({ id, "aria-invalid": !!error, "aria-describedby": error || hint ? note : undefined })}
      {error ? <FieldError id={note}>{error}</FieldError> : hint && <FieldDescription id={note}>{hint}</FieldDescription>}
    </Field>
  )
}

/** Một nhóm ô có tiêu đề. Form dài thì chia nhóm, mỗi nhóm một chủ đề. */
export function FormSection({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle role="heading" aria-level={2}>
          {title}
        </CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">{children}</CardContent>
    </Card>
  )
}

/** Ô nhập số có đơn vị; tự chèn dấu chấm hàng nghìn khi gõ. */
export function NumberInput({ value, onChange, unit, ...control }: Partial<ControlProps> & { value: number | null; onChange: (value: number | null) => void; unit: string; placeholder?: string }) {
  return (
    <InputGroup>
      <InputGroupInput
        {...control}
        inputMode="numeric"
        className="tabular"
        value={value === null ? "" : formatNumber(value)}
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "").slice(0, 12)
          onChange(digits ? Number(digits) : null)
        }}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupText>{unit}</InputGroupText>
      </InputGroupAddon>
    </InputGroup>
  )
}

const amountText = (value: number | null) => (value === null ? "" : new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 3 }).format(value))
/** "2.500,5" thành 2500.5 */
const amountOf = (text: string) => (/\d/.test(text) ? Number(text.replace(/\./g, "").replace(",", ".")) : null)

/**
 * Ô nhập khối lượng hoặc giá, kèm danh sách đơn vị. Đổi đơn vị thì con số tự quy đổi, giá trị thật giữ nguyên.
 * Trang tính ra kg hoặc ₫/kg bằng toKg và toPrice.
 */
export function UnitInput({ value, onChange, units, kind, ...control }: Partial<ControlProps> & { value: Measure; onChange: (value: Measure) => void; units: Unit[]; kind: "weight" | "price"; placeholder?: string }) {
  const [typed, setTyped] = useState("")
  const name = (unit: Unit) => (kind === "price" ? `₫/${unit.label}` : unit.label)
  return (
    <InputGroup>
      <InputGroupInput
        {...control}
        inputMode="decimal"
        className="tabular"
        value={typed && amountOf(typed) === value.amount ? typed : amountText(value.amount)}
        onChange={(event) => {
          // Dấu chấm gõ ở cuối là dấu phẩy thập phân; các dấu chấm khác do ô tự chèn để tách hàng nghìn.
          const [whole, ...rest] = event.target.value.replace(/\.$/, ",").replace(/[^\d,]/g, "").split(",")
          const text = whole.slice(0, 12)
          const next = rest.length ? `${amountText(Number(text))},${rest.join("").slice(0, 3)}` : amountText(text ? Number(text) : null)
          setTyped(next)
          onChange({ ...value, amount: amountOf(next) })
        }}
      />
      <InputGroupAddon align="inline-end" className="mr-0! self-stretch py-0 pr-0">
        <Select value={value.unit} onValueChange={(unit) => onChange(switchUnit(value, unit, units, kind))}>
          <SelectTrigger aria-label={kind === "price" ? "Đơn vị tính giá" : "Đơn vị tính số lượng"} className="h-full! rounded-l-none border-0 border-l bg-muted font-medium text-foreground"><SelectValue>{name(units.find((unit) => unit.code === value.unit) ?? units[0])}</SelectValue></SelectTrigger>
          <SelectContent align="end">
            {units.map((unit) => (
              <SelectItem key={unit.code} value={unit.code} textValue={name(unit)}>
                {name(unit)}
                {unit.kg !== 1 && <span className="text-muted-foreground">{formatNumber(unit.kg)} kg</span>}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </InputGroupAddon>
    </InputGroup>
  )
}

export type Option = { value: string; label: string; hint?: string }

/** Danh sách chọn có tìm kiếm không dấu. Dùng khi có trên khoảng 7 lựa chọn. */
export function Combobox({ options, value, onChange, placeholder = "Chọn", searchPlaceholder = "Gõ để tìm", ...control }: Partial<ControlProps> & { options: Option[]; value: string; onChange: (value: string) => void; placeholder?: string; searchPlaceholder?: string }) {
  const [open, setOpen] = useState(false)
  const selected = options.find((option) => option.value === value)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button {...control} type="button" variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between rounded-lg border-input px-3 font-normal hover:bg-card">
          <span className={cn("truncate", !selected && "text-muted-foreground")}>{selected?.label ?? placeholder}</span>
          <ChevronsUpDown className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-(--radix-popover-trigger-width) min-w-64 p-0">
        <Command filter={(_, search, keywords) => (plain(keywords?.join(" ") ?? "").includes(plain(search)) ? 1 : 0)}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>Không tìm thấy</CommandEmpty>
            {options.map((option) => (
              <CommandItem
                key={option.value}
                value={option.value}
                keywords={[option.label, option.hint ?? ""]}
                onSelect={() => {
                  onChange(option.value)
                  setOpen(false)
                }}
              >
                <span className="flex-1">
                  {option.label}
                  {option.hint && <span className="block text-sm text-muted-foreground">{option.hint}</span>}
                </span>
                {option.value === value && <Check aria-label="Đang chọn" />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
