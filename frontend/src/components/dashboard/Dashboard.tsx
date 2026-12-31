// The parts of an area's overview page: an opening block, a row of figures and a 12-column grid of cards.
// Shared by the coordinator, buyer and supplier areas so the three overviews look the same.
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, type LucideIcon } from "lucide-react";
import photo from "@/assets/hero-harvest.jpg";
import { Sprig } from "@/components/farmora/crop-art";
import { Button } from "@/components/ui/button";
import { greeting } from "@/lib/format";
import { cn } from "@/lib/utils";
import { LOCALE } from "@/i18n";
import "./dashboard.css";

export type DotTone = "green" | "blue" | "teal" | "rose" | "orange" | "violet";

/** Page frame of an overview; every other part goes inside. */
export function DashPage({ children }: { children: ReactNode }) {
  return <main className="ph-main db-page">{children}</main>;
}

/** Opening block of an overview: the farm photo under forest green, joined to the menu bar. The first action is the main one. */
export function DashHero({ name, summary, actions }: { name: string; summary: ReactNode; actions: { label: string; to: string; icon: LucideIcon }[] }) {
  return (
    <section className="band db-hero relative overflow-hidden pb-20">
      <div aria-hidden className="absolute inset-0">
        <img src={photo} alt="" className="size-full object-cover object-[50%_40%]" />
        <span className="absolute inset-0 bg-background/45" />
        <span className="absolute inset-0 bg-linear-to-r from-background via-background/75 to-transparent" />
      </div>
      <div className="page-grid relative">
        <div className="py-7 md:max-w-2/3 md:py-9">
          <p className="text-sm text-muted-foreground">{new Date().toLocaleDateString(LOCALE, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
          <h1 className="title mt-1 text-3xl text-foreground md:text-4xl">
            {greeting()}, <span className="text-title-accent">{name}</span>
          </h1>
          <p className="mt-2 max-w-xl">{summary}</p>
          <div className="mt-5 flex flex-wrap gap-2 max-sm:*:flex-1">
            {actions.map(({ label, to, icon: Icon }, index) => (
              <Button key={to} asChild variant={index === 0 ? "default" : "outline"}>
                <Link to={to}>
                  <Icon aria-hidden="true" /> {label}
                </Link>
              </Button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The figures of an overview, raised over the opening block. */
export function KpiRow({ children }: { children: ReactNode }) {
  return <section className="relative z-10 -mt-20 mb-5 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">{children}</section>;
}

/** One figure that opens its list. `todo`: the figure to act on now, highlighted while it is not zero. One per page. */
export function Kpi({ icon: Icon, value, label, sub, to, todo }: { icon: LucideIcon; value: number | string; label: string; sub: string; to: string; todo?: boolean }) {
  return (
    <Link
      to={to}
      className={cn(
        "group/kpi relative flex flex-col overflow-hidden rounded-xl p-4 text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset",
        todo && value !== 0 ? "leaf" : "bg-card ring-1 ring-border hover:ring-primary/50"
      )}
    >
      <Sprig className="absolute -right-3 -bottom-4 size-20 text-primary/6" />
      <span className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" /> {label}
      </span>
      <strong className="mt-1 font-heading text-3xl font-normal text-primary">{value}</strong>
      <span className="text-sm text-muted-foreground">{sub}</span>
    </Link>
  );
}

export function DashCard({
  title,
  icon: Icon,
  action,
  span,
  children,
}: {
  title: string;
  icon: LucideIcon;
  action?: { label: string; to: string };
  /** Columns of the 12-column grid. */
  span: 5 | 6 | 7;
  children: ReactNode;
}) {
  return (
    <section className={`db-card db-span-${span}`}>
      <header className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <Icon className="size-4.5 text-primary" aria-hidden="true" /> {title}
        </h2>
        {action && (
          <Button asChild variant="link" size="sm" className="px-0">
            <Link to={action.to}>
              {action.label} <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        )}
      </header>
      {children}
    </section>
  );
}

/** A labelled horizontal bar per row, one hue (magnitude). */
export function Bars({ rows, unit }: { rows: { label: string; value: number; to?: string }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className="db-bars">
      {rows.map((row) => {
        const inner = (
          <>
            <span className="db-bar-name">{row.label}</span>
            <span className="db-bar-track">
              <span className="db-bar" style={{ width: `${(row.value / max) * 100}%` }} title={`${row.label}: ${row.value} ${unit}`} />
            </span>
            <span className="db-bar-value">{row.value}</span>
          </>
        );
        return <li key={row.label}>{row.to ? <Link to={row.to}>{inner}</Link> : <div>{inner}</div>}</li>;
      })}
    </ul>
  );
}

/** One line for a card with nothing to do. */
export function DashEmpty({ children }: { children: ReactNode }) {
  return (
    <p className="db-empty">
      <CheckCircle2 size={16} aria-hidden="true" /> {children}
    </p>
  );
}

/** A row of a `db-list`: a coloured dot, a title with a small line, then the time left and a badge. */
export function DashRow({ to, tone, title, sub, wait, badge }: { to: string; tone: DotTone; title: ReactNode; sub: ReactNode; wait?: ReactNode; badge?: ReactNode }) {
  return (
    <li>
      <Link to={to}>
        <span className={`db-dot db-dot--${tone}`} aria-hidden="true" />
        <span className="db-list-text">
          <strong>{title}</strong>
          <small>{sub}</small>
        </span>
        {/* An empty cell keeps the badge in the last column. */}
        {wait || (badge ? <span /> : null)}
        {badge}
      </Link>
    </li>
  );
}
