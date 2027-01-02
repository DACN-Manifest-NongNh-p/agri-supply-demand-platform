// The next months side by side, with the harvest of each plan as a bar.
import { Link } from "react-router-dom";
import { formatCalendarDate, formatNumber } from "@/lib/format";
import { cropName } from "@/lib/supply/labels";
import type { Harvest } from "@/lib/supplier/home";
import { cn } from "@/lib/utils";
import { localeFormat, t } from "@/i18n";

const MONTHS = 6;
const monthName = localeFormat((locale) => new Intl.DateTimeFormat(locale, { month: "short" }));

/** Place of a day on the calendar in %, every month being equally wide. `after`: the end of that day. */
function place(date: Date, from: Date, after = 0) {
  const month = (date.getFullYear() - from.getFullYear()) * 12 + date.getMonth() - from.getMonth();
  const days = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  return Math.min(100, Math.max(0, ((month + (date.getDate() - 1 + after) / days) / MONTHS) * 100));
}

const parse = (iso: string) => {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
};

export function HarvestTimeline({ harvests, today, to }: { harvests: Harvest[]; today: Date; to: (planId: string) => string }) {
  const from = new Date(today.getFullYear(), today.getMonth(), 1);
  const now = place(today, from);
  return (
    <div className="relative flex flex-1 flex-col pb-6">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 bottom-6 grid grid-cols-6 divide-x">
        {Array.from({ length: MONTHS }, (_, index) => (
          <span key={index} className="text-center text-sm whitespace-nowrap text-muted-foreground max-sm:text-xs">
            {monthName.format(new Date(from.getFullYear(), from.getMonth() + index, 1))}
          </span>
        ))}
      </div>
      <span aria-hidden="true" className="absolute top-7 bottom-0 border-l-2 border-dashed border-primary/60" style={{ left: `${now}%` }}>
        <span className="absolute bottom-0 left-1.5 text-sm whitespace-nowrap text-muted-foreground">{t("supplier.home.today")}</span>
      </span>
      <ul className="relative mt-7 grid gap-1">
        {harvests.map(({ planId, productName, productNameVi, varietyName, harvestFrom, harvestTo, expectedKg }) => {
          const start = place(parse(harvestFrom), from);
          const end = Math.max(start + 2, place(parse(harvestTo), from, 1));
          const late = start > 50;
          const tonnes = t("common.tonnes", { value: formatNumber(expectedKg / 1000) });
          return (
            <li key={planId}>
              <Link to={to(planId)} className="block rounded-lg py-1.5 outline-none hover:bg-accent/50 focus-visible:ring-3 focus-visible:ring-ring/60">
                <span className={cn("block truncate font-medium", late && "text-right")} style={late ? { paddingRight: `${100 - end}%` } : { paddingLeft: `${start}%` }}>
                  {cropName(productName, productNameVi)} {varietyName}
                </span>
                <span className="sr-only">
                  {formatCalendarDate(parse(harvestFrom))} – {formatCalendarDate(parse(harvestTo))}
                </span>
                <span className="relative mt-0.5 block h-5">
                  <span aria-hidden="true" className="absolute inset-y-0 rounded-full bg-bar" style={{ left: `${start}%`, width: `${end - start}%` }} />
                  <span className="tabular absolute inset-y-0 flex items-center px-2 text-sm whitespace-nowrap" style={late ? { right: `${100 - start}%` } : { left: `${end}%` }}>
                    {tonnes}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
