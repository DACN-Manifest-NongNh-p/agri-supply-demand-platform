import { useId, useState, type ReactNode } from "react"
import { Check, ChevronsUpDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { t } from "@/i18n"
import { formatNumber, plain } from "@/lib/format"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field"
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"

type ControlProps = { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined }

/** Label, control, hint and error. An optional field says so in words; there is no red star. */
export function FormField({ label, hint, error, optional, className, children }: { label: string; hint?: string; error?: string; optional?: boolean; className?: string; children: (props: ControlProps) => ReactNode }) {
  const id = useId()
  const note = `${id}-note`
  return (
    <Field data-invalid={!!error} className={className}>
      <FieldLabel htmlFor={id} className="text-foreground">
        {label}
        {optional && <span className="font-normal text-muted-foreground">{t("controls.optional")}</span>}
      </FieldLabel>
      {children({ id, "aria-invalid": !!error, "aria-describedby": error || hint ? note : undefined })}
      {error ? <FieldError id={note}>{error}</FieldError> : hint && <FieldDescription id={note}>{hint}</FieldDescription>}
    </Field>
  )
}

/** A titled group of fields, one subject each. */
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

/** A whole number with its unit; thousands are grouped while typing. */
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

export type Option = { value: string; label: string; hint?: string }

/** A list with a search box that ignores accents, for more than about 7 choices. */
export function Combobox({ options, value, onChange, placeholder = t("common.choose"), searchPlaceholder = t("controls.search"), ...control }: Partial<ControlProps> & { disabled?: boolean; options: Option[]; value: string; onChange: (value: string) => void; placeholder?: string; searchPlaceholder?: string }) {
  const [open, setOpen] = useState(false)
  const selected = options.find((option) => option.value === value)
  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button {...control} type="button" variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between rounded-lg border-input px-3 font-normal hover:bg-card">
          <span className={cn("truncate", !selected && "text-muted-foreground")}>{selected?.label ?? placeholder}</span>
          <ChevronsUpDown className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="z-101 w-(--radix-popover-trigger-width) min-w-64 p-0">
        <Command filter={(_, search, keywords) => (plain(keywords?.join(" ") ?? "").includes(plain(search)) ? 1 : 0)}>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{t("controls.noMatch")}</CommandEmpty>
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
                {option.value === value && <Check aria-label={t("common.selected")} />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
