// The apps of a role on one line, in the order of the work: circles on a line, and a fork where several ways are open.
// Apps to look things up in stand apart as squares, after a divider.
import { Lock, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

export type JourneyApp = {
  icon: LucideIcon;
  /** The full name, read out by screen readers. */
  name: string;
  /** A shorter name to show. */
  label?: string;
  to: string;
  /** Records waiting for the user. Zero is not shown. */
  count?: number | null;
  locked?: boolean;
};
export type JourneySegment = { kind: "line" | "fork" | "lookup"; apps: JourneyApp[] };

/** Overlaps the lower edge of the opening block of a home page. Below 1280px it is a plain grid of icons. */
export function JourneyNav({ segments }: { segments: JourneySegment[] }) {
  return (
    <nav aria-label={t("workspace.apps")} className="relative z-10 -mt-20 mb-5 rounded-xl border bg-card p-4 text-card-foreground xl:px-2 xl:py-6">
      <div className="grid grid-cols-4 gap-x-1 gap-y-4 md:grid-cols-6 xl:flex xl:gap-0">
        {segments.map((segment, index) => {
          const { kind, apps } = segment;
          const half = `calc(50% / ${apps.length})`;
          return kind === "fork" ? (
            <div key={index} className="contents xl:relative xl:grid xl:w-94 xl:shrink-0 xl:grid-cols-2 xl:content-start xl:gap-2 xl:px-5 xl:pt-1.5">
              <span aria-hidden className="absolute inset-x-0 top-[27px] h-[62px] rounded-b-xl border-6 max-xl:hidden" />
              {apps.map((app) => (
                <AppLink key={app.name} app={app} pill />
              ))}
            </div>
          ) : kind === "lookup" ? (
            <div key={index} className="contents xl:flex xl:border-l" style={{ flex: `${apps.length} 1 0` }}>
              {apps.map((app) => (
                <AppLink key={app.name} app={app} square />
              ))}
            </div>
          ) : (
            <div key={index} className="contents xl:relative xl:flex" style={{ flex: `${apps.length} 1 0` }}>
              {/* The line starts at the first circle of the journey and ends at the last one. */}
              <span aria-hidden className="absolute top-[27px] h-1.5 bg-border max-xl:hidden" style={{ left: index === 0 ? half : 0, right: !segments[index + 1] || segments[index + 1].kind === "lookup" ? half : 0 }} />
              {apps.map((app) => (
                <AppLink key={app.name} app={app} />
              ))}
            </div>
          );
        })}
      </div>
    </nav>
  );
}

function AppLink({ app: { icon: Icon, name, label = name, to, count, locked }, pill, square }: { app: JourneyApp; pill?: boolean; square?: boolean }) {
  const mark = cn("absolute -top-1 left-[calc(50%+0.75rem)] grid h-5.5 min-w-5.5 place-items-center rounded-full px-1.5 text-xs font-semibold xl:left-[calc(50%+1rem)]", pill && "xl:static xl:ml-auto");
  return (
    <Link
      to={to}
      aria-label={locked ? `${name}, ${t("supplier.home.needsVerification")}` : count ? t("supplier.home.waitingCount", { name, count }) : name}
      className={cn(
        "group/app relative flex min-w-0 flex-col items-center gap-1.5 rounded-lg text-center outline-none focus-visible:ring-3 focus-visible:ring-ring/60 xl:flex-1",
        pill && "xl:h-12 xl:flex-row xl:gap-2 xl:rounded-full xl:border xl:bg-secondary xl:px-3 xl:text-left xl:hover:border-primary/50 xl:hover:bg-accent"
      )}
    >
      <span
        className={cn(
          "grid size-12 shrink-0 place-items-center rounded-full border bg-secondary text-primary group-hover/app:border-primary/50 group-hover/app:bg-accent xl:size-15",
          square && "rounded-xl",
          pill && "xl:size-auto xl:border-0 xl:bg-transparent xl:group-hover/app:bg-transparent",
          locked && "text-muted-foreground"
        )}
      >
        <Icon aria-hidden className={cn("size-5.5 xl:size-6.5", pill && "xl:size-5.5")} />
      </span>
      <span className={cn("line-clamp-3 text-sm leading-tight xl:line-clamp-2 font-medium text-balance", !pill && "xl:px-1")}>{label}</span>
      {locked ? (
        <span aria-hidden className={cn(mark, "bg-muted text-muted-foreground")}>
          <Lock className="size-3.5" />
        </span>
      ) : (
        !!count && (
          <span aria-hidden className={cn(mark, "tabular bg-mango text-mango-foreground")}>
            {count}
          </span>
        )
      )}
    </Link>
  );
}
