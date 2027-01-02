// The state behind FilterBar (filter-bar.tsx).
import { useState } from "react"
import { plain } from "@/lib/format"

/** One criterion. The most used come first; "group" names its group in the filter dialog. */
export type Filter<Row> = { key: string; label: string; group?: string; options: (Choice & { test: (row: Row) => boolean })[] }
type Choice = { value: string; label: string }
export type Field = { key: string; label: string; group?: string; options: Choice[] }
export type Values = Record<string, string>

/** Choices made from the data itself, so that none of them empties the list. */
export const optionsOf = <Row,>(rows: Row[], read: (row: Row) => string) =>
  [...new Set(rows.map(read))].sort((a, b) => a.localeCompare(b, "vi")).map((value) => ({ value, label: value, test: (row: Row) => read(row) === value }))

const matches = <Row,>(filter: Filter<Row>, value: string | undefined, row: Row) => !value || !!filter.options.find((option) => option.value === value)?.test(row)

/** Search and filter a list: the rows left, and all FilterBar needs. */
export function useFilters<Row>(rows: Row[], text: (row: Row) => string, filters: Filter<Row>[], initial: Values = {}) {
  const [search, setSearch] = useState("")
  const [values, setValues] = useState<Values>(initial)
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
      filters: filters.map(({ key, label, group, options }): Field => ({ key, label, group, options })),
    },
  }
}

export type Bar = ReturnType<typeof useFilters<unknown>>["bar"]
