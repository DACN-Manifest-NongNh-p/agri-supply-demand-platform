// The menu bar of every signed-in area: logo, the sections with their icons, then messages, notifications and the
// account. On a phone the sections move to a menu at the bottom of the screen.
// A section with several pages opens a small panel (on hover or click) listing them, with figures and the next step.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown, Ellipsis, type LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Brand } from "./Brand";
import { LanguageSwitch } from "./LanguageSwitch";
import { isCurrent, isGroup, onPage, type NavGroup, type NavItem, type NavPage } from "./nav";
import { useMenuBar } from "./useMenuBar";
import { t } from "@/i18n";

const TAB =
  "flex h-control items-center gap-2 rounded-full px-3.5 text-base font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/60 md:max-lg:gap-1.5 md:max-lg:px-2.5";
const TAB_ON = "bg-accent font-semibold text-foreground";

const OPEN_DELAY = 70;
const CLOSE_DELAY = 180;
/** Sections beyond this many go under "More" where the bar is narrow. */
const FIRST = 4;

type Props = {
  /** For screen readers: "Supplier workspace". */
  label: string;
  nav: NavItem[];
  /** Messages, notifications and account. */
  actions: ReactNode;
};

export function AreaHeader({ label, nav, actions }: Props) {
  const { pathname, search } = useLocation();
  const here = `${pathname}${search}`;
  const { bar, compact, merged } = useMenuBar(pathname);
  const many = nav.length > FIRST;
  const first = many ? nav.slice(0, FIRST) : nav;
  const rest = nav.slice(FIRST);
  const more: NavGroup = { label: t("workspace.more"), icon: Ellipsis, pages: rest.flatMap((item) => (isGroup(item) ? item.pages : [item])) };

  return (
    <>
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3">
        {t("workspace.skipToContent")}
      </a>
      <header ref={bar} data-nav-chrome data-merged={merged || undefined} className="band glass sticky top-0 z-40 text-base">
        <div className="mx-auto flex h-14 max-w-[78rem] items-center gap-2 px-4 md:grid md:grid-cols-[1fr_auto_1fr] md:max-xl:gap-2">
          <Brand to="/" label={t("common.farmoraHomePage")} compact={compact} />
          <nav aria-label={label} className={cn("flex items-center gap-1 max-md:hidden", many && "md:max-lg:[&_svg]:hidden lg:*:px-2")}>
            {first.map((item) => (
              <Tab key={item.label} item={item} here={here} />
            ))}
            {rest.map((item) => (
              <Tab key={item.label} item={item} here={here} className="max-xl:hidden" />
            ))}
            {many && <Tab item={more} here={here} className="xl:hidden" />}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <LanguageSwitch className="max-xl:hidden" />
            {actions}
          </div>
        </div>
      </header>
      <BottomMenu label={label} items={many ? [...first, more] : nav} here={here} />
    </>
  );
}

/** The pages behind a section's button, so the assistant knows which one to open (chatbot/agent/actions.ts). */
const targetsOf = (group: NavGroup) => group.pages.map((page) => page.to).join(" ");

function Tab({ item, here, className }: { item: NavItem; here: string; className?: string }) {
  if (isGroup(item)) return <GroupTab group={item} here={here} className={className} />;
  const current = onPage(here, item);
  return (
    <Link to={item.to} aria-current={current ? "page" : undefined} className={cn(TAB, current && TAB_ON, className)}>
      <item.icon aria-hidden className="size-4.5 shrink-0" />
      {/* The short label where the full ones would not fit beside each other. */}
      <span className={cn(item.short && "max-[84rem]:hidden")}>{item.label}</span>
      {item.short && <span className="min-[84rem]:hidden">{item.short}</span>}
      {item.barCount === undefined ? item.dot && <Dot /> : <BarCount count={item.barCount} />}
    </Link>
  );
}

const Dot = () => (
  <span className="size-2 rounded-full bg-mango">
    <span className="sr-only">{t("workspace.waitingForYou")}</span>
  </span>
);

/** The number beside a name on the menu bar; nothing when nothing waits. */
const BarCount = ({ count }: { count: number }) =>
  count > 0 && (
    <span className="tabular rounded-full bg-mango px-2 text-xs font-semibold text-mango-foreground">
      {count} <span className="sr-only">{t("workspace.waitingForYou")}</span>
    </span>
  );

function GroupTab({ group, here, className }: { group: NavGroup; here: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const button = useRef<HTMLButtonElement>(null);
  // Opened by moving the pointer: leave the keyboard focus where it is.
  const hovered = useRef(false);
  const later = (next: boolean) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      if (next) hovered.current = true;
      setOpen(next);
    }, next ? OPEN_DELAY : CLOSE_DELAY);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);

  // A new page closes the panel (reset while rendering, not in an effect).
  const [shownPath, setShownPath] = useState(here);
  if (shownPath !== here) {
    setShownPath(here);
    setOpen(false);
  }

  const current = isCurrent(here, group);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <button
          ref={button}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          data-nav-targets={targetsOf(group)}
          data-current={current || undefined}
          className={cn(TAB, open && "bg-accent text-foreground", current && TAB_ON, className)}
          onPointerEnter={(event) => event.pointerType === "mouse" && !open && later(true)}
          onPointerLeave={(event) => event.pointerType === "mouse" && hovered.current && later(false)}
          onClick={() => {
            window.clearTimeout(timer.current);
            // A click on a panel that opened by hovering keeps it open.
            setOpen(!open || hovered.current);
            hovered.current = false;
          }}
        >
          <group.icon aria-hidden className="size-4.5 shrink-0" />
          {group.short ?? group.label}
          {group.barCount !== undefined && (
            <>
              <BarCount count={group.barCount} />
              <ChevronDown aria-hidden className="size-4 shrink-0" />
            </>
          )}
        </button>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={8}
        collisionPadding={16}
        aria-label={group.label}
        className="w-88 max-w-[calc(100vw-2rem)] gap-0 overflow-hidden p-0"
        onOpenAutoFocus={(event) => hovered.current && event.preventDefault()}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          // Not when something else took the focus meanwhile, such as another panel that was just opened.
          if (!hovered.current && document.activeElement === document.body) button.current?.focus({ preventScroll: true });
        }}
        onInteractOutside={(event) => button.current?.contains(event.target as Node) && event.preventDefault()}
        onPointerEnter={() => window.clearTimeout(timer.current)}
        onPointerLeave={(event) => event.pointerType === "mouse" && hovered.current && later(false)}
      >
        <PageLinks pages={group.pages} here={here} />
        <Summary group={group} />
      </PopoverContent>
    </Popover>
  );
}

function PageLinks({ pages, here, onPick }: { pages: NavPage[]; here: string; onPick?: () => void }) {
  return (
    <ul className="p-1.5">
      {pages.map((page) => {
        const current = onPage(here, page);
        return (
          <li key={page.to}>
            <Link
              to={page.to}
              onClick={onPick}
              aria-current={current ? "page" : undefined}
              className={cn("flex items-center gap-3 rounded-lg p-2 text-base outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/60", current && "bg-secondary")}
            >
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", current ? "bg-lime text-lime-foreground" : "bg-secondary text-primary")}>
                <page.icon aria-hidden className="size-4.5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{page.label}</span>
                {page.hint && <span className="block text-sm text-muted-foreground">{page.hint}</span>}
              </span>
              {!!page.count && (
                <span className="rounded-full bg-mango px-2 text-xs font-semibold text-mango-foreground">
                  {page.count} <span className="sr-only">{t("workspace.waitingForYou")}</span>
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Summary({ group: { summary }, onPick }: { group: NavGroup; onPick?: () => void }) {
  if (!summary) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t bg-muted/60 py-2 pr-2 pl-4">
      <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {summary.stats?.map((stat) => (
          <div key={stat.label} className="flex gap-1.5">
            <dt className="text-muted-foreground">{stat.label}</dt>
            <dd className={cn("font-semibold tabular-nums", stat.alert && "text-warning")}>{stat.value}</dd>
          </div>
        ))}
      </dl>
      {summary.action && (
        <Button variant="ghost" size="sm" className="ml-auto" asChild>
          <Link to={summary.action.to} onClick={onPick}>
            {summary.action.label} <ArrowRight />
          </Link>
        </Button>
      )}
    </div>
  );
}

/** The same sections at the bottom of a phone's screen, within reach of the thumb. */
function BottomMenu({ label, items, here }: { label: string; items: NavItem[]; here: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const group = items.filter(isGroup).find((item) => item.label === open);
  const close = () => setOpen(null);
  const cell = (current: boolean) =>
    cn("flex min-w-0 flex-1 flex-col items-center gap-1 px-1 py-2 text-xs font-medium text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/60 focus-visible:ring-inset", current && "font-semibold text-foreground");
  const face = (item: { icon: LucideIcon; label: string; short?: string; dot?: boolean }, current: boolean) => (
    <>
      <span className={cn("relative rounded-full px-4 py-1", current && "bg-lime text-lime-foreground")}>
        <item.icon aria-hidden className="size-6" />
        {item.dot && (
          <span className="absolute top-0.5 right-2.5">
            <Dot />
          </span>
        )}
      </span>
      {item.short ?? item.label}
    </>
  );
  return (
    <>
      <nav aria-label={label} data-bottom-menu className="fixed inset-x-0 bottom-0 z-40 flex border-t bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
        {items.map((item) => {
          const current = isCurrent(here, item);
          return isGroup(item) ? (
            <button key={item.label} type="button" aria-haspopup="dialog" data-nav-targets={targetsOf(item)} className={cell(current)} onClick={() => setOpen(item.label)}>
              {face(item, current)}
            </button>
          ) : (
            <Link key={item.label} to={item.to} aria-current={current ? "page" : undefined} className={cell(current)}>
              {face(item, current)}
            </Link>
          );
        })}
      </nav>
      <Sheet open={!!group} onOpenChange={(next) => !next && close()}>
        {group && (
          <SheetContent side="bottom" className="z-101 gap-0 rounded-t-xl pb-[env(safe-area-inset-bottom)]">
            <SheetHeader>
              <SheetTitle className="font-sans text-lg font-semibold normal-case">{group.label}</SheetTitle>
              <SheetDescription className="sr-only">{t("workspace.pagesInThisSection")}</SheetDescription>
            </SheetHeader>
            <PageLinks pages={group.pages} here={here} onPick={close} />
            <Summary group={group} onPick={close} />
          </SheetContent>
        )}
      </Sheet>
    </>
  );
}
