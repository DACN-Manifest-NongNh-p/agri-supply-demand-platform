import { dataLabel } from "@/i18n";

// The values of a Combobox: what is stored, what is shown, and an optional hint.
export type Option = { value: string; label: string; hint?: string };

/** Options from a list of values (stored as they are, shown translated) or from a value → label map. */
export const toOptions = (values: readonly string[] | Record<string, string>): Option[] =>
  Array.isArray(values) ? values.map((value) => ({ value, label: dataLabel(value) })) : Object.entries(values).map(([value, label]) => ({ value, label }));
