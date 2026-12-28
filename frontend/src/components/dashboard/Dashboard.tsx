// The parts of an area's overview page: a photo banner, a row of KPI tiles and a 12-column grid of cards.
// Shared by the coordinator, buyer and supplier areas so the three overviews look the same.
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, type LucideIcon } from "lucide-react";
import { greeting } from "@/lib/format";
import "./dashboard.css";

export type KpiTone = "blue" | "teal" | "violet" | "orange" | "rose" | "green";
export type DotTone = "green" | "blue" | "teal" | "rose" | "orange" | "violet";
export type CardPhoto = "people" | "fields" | "harvest" | "greens" | "port" | "market" | "produce" | "transport";

/** Page frame of an overview; every other part goes inside. */
export function DashPage({ children }: { children: ReactNode }) {
  return <main className="ph-main db-page">{children}</main>;
}

/** Greeting banner. The first action is the main one (lime). */
export function DashHero({ name, summary, actions }: { name: string; summary: ReactNode; actions: { label: string; to: string; icon: LucideIcon }[] }) {
  return (
    <section className="db-hero">
      <div>
        <p>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        <h1>
          {greeting()}, {name}
        </h1>
        <span>{summary}</span>
      </div>
      <div className="db-hero-actions">
        {actions.map(({ label, to, icon: Icon }, index) => (
          <Link key={to} to={to} className={index === 0 ? "db-btn db-btn--lime" : "db-btn"}>
            <Icon size={16} aria-hidden="true" /> {label}
          </Link>
        ))}
      </div>
    </section>
  );
}

export function Kpi({ icon: Icon, tone, value, label, sub, to }: { icon: LucideIcon; tone: KpiTone; value: number | string; label: string; sub: string; to: string }) {
  return (
    <Link to={to} className={`db-kpi db-kpi--${tone}`}>
      <span className="db-kpi-icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <strong>{value}</strong>
      <span className="db-kpi-label">{label}</span>
      <small>{sub}</small>
    </Link>
  );
}

export function DashCard({
  title,
  icon: Icon,
  action,
  span,
  photo,
  children,
}: {
  title: string;
  icon: LucideIcon;
  action?: { label: string; to: string };
  /** Columns of the 12-column grid. */
  span: 5 | 6 | 7;
  photo: CardPhoto;
  children: ReactNode;
}) {
  return (
    <section className={`db-card db-span-${span} db-photo-${photo}`}>
      <header className="db-card-head">
        <h2>
          <Icon size={17} aria-hidden="true" /> {title}
        </h2>
        {action && (
          <Link to={action.to} className="db-card-link">
            {action.label} <ArrowRight size={14} aria-hidden="true" />
          </Link>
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
