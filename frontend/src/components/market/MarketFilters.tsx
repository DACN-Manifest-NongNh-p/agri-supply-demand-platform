// The filters of the market. They live in the page address and the server applies them, so a search can be
// reloaded, shared or come back to.
import { useEffect, useState, type FormEvent } from "react";
import { Search, SlidersHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DateField } from "@/components/ui/DateField";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { UnitSwitch } from "@/components/farmora/unit-switch";
import { useSite } from "@/lib/site";
import { useCatalog } from "@/lib/supply/api";
import { cropName } from "@/lib/supply/labels";
import type { MarketFilter } from "@/lib/supply/types";
import { dataLabel, t } from "@/i18n";

export type SetFilter = (changes: Record<string, string | number | boolean | undefined>) => void;

const ALL = "all";
/** The fields of the dialog, counted together on its button. */
const MORE = ["province", "priceMin", "priceMax", "minQuantityKg", "availableFrom", "availableTo"] as const;

export function MarketFilters({ filter, set }: { filter: MarketFilter; set: SetFilter }) {
  const site = useSite();
  const catalog = useCatalog();
  const products = site.products.filter((product) => product.active && product.id !== undefined);
  const product = products.find((item) => item.id === filter.productId);
  const varieties = catalog.varieties.filter((item) => !product || item.crop === product.name);
  // One choice per rank: each produce names its own grades.
  const grades = [...new Map(catalog.grades.filter((item) => !product || item.crop === product.name).map((item) => [item.rank, item.name]))].sort(([a], [b]) => a - b);

  const [typed, setTyped] = useState(filter.q ?? "");
  const [seen, setSeen] = useState(filter.q);
  if (filter.q !== seen) {
    setSeen(filter.q);
    if ((filter.q ?? "") !== typed.trim()) setTyped(filter.q ?? "");
  }
  useEffect(() => {
    if (typed.trim() === (filter.q ?? "")) return;
    const timer = window.setTimeout(() => set({ q: typed.trim() }), 400);
    return () => window.clearTimeout(timer);
  }, [typed, filter.q, set]);

  const choose = (label: string, value: string | number | undefined, options: [string, string][], onChange: (value: string | undefined) => void) => (
    <Select value={value === undefined ? ALL : String(value)} onValueChange={(next) => onChange(next === ALL ? undefined : next)}>
      <SelectTrigger aria-label={label} className="max-sm:flex-1">
        <span className="text-muted-foreground">{label}:</span>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL}>{t("common.all")}</SelectItem>
        {options.map(([code, text]) => (
          <SelectItem key={code} value={code}>
            {text}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-56 flex-1">
        <Search aria-hidden className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input type="search" aria-label={t("buyer.supplyMarket.searchLabel")} placeholder={t("buyer.supplyMarket.searchPlaceholder")} className="pl-8" value={typed} onChange={(event) => setTyped(event.target.value)} />
      </div>
      {choose(t("common.produce"), filter.productId, products.map((item) => [String(item.id), cropName(item.name, item.nameVi)]), (next) => set({ productId: next, varietyId: undefined, maxGradeRank: undefined }))}
      {choose(t("common.variety"), filter.varietyId, varieties.map((item) => [String(item.id), dataLabel(item.name)]), (next) => set({ varietyId: next }))}
      {choose(t("buyer.supplyMarket.grade"), filter.maxGradeRank, grades.map(([rank, name]) => [String(rank), rank === 1 ? dataLabel(name) : t("buyer.supplyMarket.gradeOrBetter", { grade: dataLabel(name) })]), (next) => set({ maxGradeRank: next }))}
      <MoreFilters filter={filter} set={set} />
      <div className="ml-auto">
        <UnitSwitch />
      </div>
    </div>
  );
}

function MoreFilters({ filter, set }: { filter: MarketFilter; set: SetFilter }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const active = MORE.filter((key) => filter[key] !== undefined).length;
  const start = (next: boolean) => {
    if (next) setDraft(Object.fromEntries(MORE.map((key) => [key, String(filter[key] ?? "")])));
    setOpen(next);
  };
  const apply = (values: Record<string, string>) => {
    set(Object.fromEntries(MORE.map((key) => [key, values[key]?.trim() || undefined])));
    setOpen(false);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    apply(draft);
  };
  const number = (key: (typeof MORE)[number], label: string) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`market-${key}`}>{label}</Label>
      <Input id={`market-${key}`} type="number" min={0} inputMode="numeric" value={draft[key] ?? ""} onChange={(event) => setDraft({ ...draft, [key]: event.target.value })} />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={start}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <SlidersHorizontal /> {t("common.filters")}
          {active > 0 && <Badge className="tabular">{active}</Badge>}
        </Button>
      </DialogTrigger>
      {/* On a phone the frame slides up from the foot of the screen, over the assistant button. */}
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto max-sm:top-auto max-sm:bottom-0 max-sm:z-101 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none max-sm:data-open:slide-in-from-bottom">
        <DialogHeader>
          <DialogTitle>{t("common.filters")}</DialogTitle>
          <DialogDescription>{t("buyer.supplyMarket.filtersHint")}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="market-province">{t("buyer.supplyMarket.provinceOfOrigin")}</Label>
            <Input id="market-province" value={draft.province ?? ""} onChange={(event) => setDraft({ ...draft, province: event.target.value })} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {number("priceMin", t("buyer.supplyMarket.priceFrom"))}
            {number("priceMax", t("buyer.supplyMarket.priceTo"))}
          </div>
          {number("minQuantityKg", t("buyer.supplyMarket.atLeastKgAvailable"))}
          <div className="grid gap-4 sm:grid-cols-2">
            <DateField label={t("buyer.supplyMarket.readyFrom")} value={draft.availableFrom ?? ""} onChange={(value) => setDraft((current) => ({ ...current, availableFrom: value }))} />
            <DateField label={t("buyer.supplyMarket.readyTo")} value={draft.availableTo ?? ""} min={draft.availableFrom || undefined} onChange={(value) => setDraft((current) => ({ ...current, availableTo: value }))} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => apply({})}>
              {t("common.clearFilters")}
            </Button>
            <Button type="submit">{t("buyer.supplyMarket.apply")}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
