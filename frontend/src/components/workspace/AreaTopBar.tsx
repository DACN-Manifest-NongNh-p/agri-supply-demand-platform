// The top bar of the supplier, buyer and coordinator areas, in the landing page's style: logo on the left (back to the
// landing page), the sections in a centred pill, the bell and the account menu on the right.
// Hovering (or clicking, or focusing) a section opens one large panel with an overview of the section and
// every page in it, so the pages of a section are found in one place.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, ChevronDown, Menu, X, type LucideIcon } from "lucide-react";
import logoImage from "@/assets/logo.png";
import { NotificationBell, type Notice } from "@/components/notifications/NotificationBell";
import { useAnnouncementNotices } from "@/components/notifications/announcements";
import { ProfileMenu } from "@/components/profile/ProfileMenu";
import { notificationApi } from "@/lib/supply/api";
import type { Audience } from "@/lib/site";
import "./area-topbar.css";

export type NavPage = {
  label: string;
  to: string;
  icon: LucideIcon;
  /** One line under the name in the section's panel. */
  hint?: string;
  /** Active only on this exact path (the area's home). */
  end?: boolean;
  count?: number;
  /** Other path prefixes that belong to this page. */
  match?: string[];
};

/** The left column of a section's panel: what the section is for, a few figures and the next step. */
export type NavSummary = {
  text: string;
  stats?: { label: string; value: string | number; alert?: boolean }[];
  action?: { label: string; to: string };
};

export type NavGroup = { label: string; summary: NavSummary; pages: NavPage[] };

/** A single page, or a section of pages shown in a panel. */
export type NavItem = NavPage | NavGroup;

type Props = {
  area: "supplier" | "buyer" | "coordinator";
  audience: Audience;
  roleLabel: string;
  nav: NavItem[];
  /** Pages reached from the account menu (identity, company…). */
  menu: { label: string; to: string; icon: LucideIcon }[];
  /** Notices of the area itself, shown under the announcements and the server's notices. */
  notices?: Notice[];
  onDismiss?: (id: string) => void;
};

const isGroup = (item: NavItem): item is NavGroup => "pages" in item;

/**
 * `location` is the path with its query ("/a/b?x=1"). A page whose link has a query (a filtered list) is
 * current only when those parameters are set; a page without one matches on the path alone.
 */
function onPage(location: string, page: NavPage) {
  const [path, query = ""] = location.split("?");
  const [target, targetQuery = ""] = page.to.split("#")[0].split("?");
  if (targetQuery) {
    const want = new URLSearchParams(targetQuery);
    const have = new URLSearchParams(query);
    if ([...want.entries()].some(([key, value]) => have.get(key) !== value)) return false;
  }
  if (page.end) return path === target;
  return [target, ...(page.match ?? [])].some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

const countOf = (item: NavItem) => (isGroup(item) ? item.pages.reduce((sum, page) => sum + (page.count ?? 0), 0) : item.count ?? 0);

const OPEN_DELAY = 70;
const CLOSE_DELAY = 180;

export function AreaTopBar({ area, audience, roleLabel, nav, menu, notices = [], onDismiss }: Props) {
  const { pathname, search } = useLocation();
  const here = `${pathname}${search}`;
  const announcements = useAnnouncementNotices(audience);
  const server = useServerNotices(pathname);
  const [open, setOpen] = useState<number | null>(null);
  const [sheet, setSheet] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const centre = useRef<HTMLDivElement>(null);

  const schedule = (next: number | null, delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(next), delay);
  };
  // Moving from one open section to another switches at once; the first one waits a moment (hover intent).
  const hover = (index: number) => schedule(index, open === null ? OPEN_DELAY : 0);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // A new page closes the panel and the mobile sheet (reset while rendering, not in an effect).
  const [shownPath, setShownPath] = useState(here);
  if (shownPath !== here) {
    setShownPath(here);
    setOpen(null);
    setSheet(false);
  }

  useEffect(() => {
    if (open === null && !sheet) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(null);
        setSheet(false);
      }
    };
    const onPointer = (event: MouseEvent) => {
      if (open !== null && !centre.current?.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open, sheet]);

  const group = open !== null ? nav[open] : undefined;

  return (
    <header className={open !== null ? "ws-header is-open" : "ws-header"}>
      <div className="ws-bar">
        <Link to="/" className="ws-logo" aria-label="Farmora home page">
          <img src={logoImage} alt="" />
          <span>Farmora</span>
        </Link>

        <div className="ws-centre" ref={centre} onMouseLeave={() => schedule(null, CLOSE_DELAY)} onMouseEnter={() => window.clearTimeout(timer.current)}>
          <nav className="ws-pill" aria-label={`${roleLabel} workspace`}>
            {nav.map((item, index) => {
              const count = countOf(item);
              if (!isGroup(item)) {
                return (
                  <Link key={item.to} to={item.to} className={onPage(here, item) ? "ws-tab is-active" : "ws-tab"} onMouseEnter={() => schedule(null, 0)} aria-current={onPage(here, item) ? "page" : undefined}>
                    {item.label}
                    {count > 0 && <span className="ws-count">{count}</span>}
                  </Link>
                );
              }
              const active = item.pages.some((page) => onPage(here, page));
              const classes = ["ws-tab", active && "is-active", open === index && "is-open"].filter(Boolean).join(" ");
              return (
                <button
                  key={item.label}
                  type="button"
                  className={classes}
                  aria-expanded={open === index}
                  aria-controls="ws-mega"
                  data-nav-targets={item.pages.map((page) => page.to).join(" ")}
                  onMouseEnter={() => hover(index)}
                  onClick={() => {
                    window.clearTimeout(timer.current);
                    setOpen(index);
                  }}
                >
                  {item.label}
                  {count > 0 && <span className="ws-count">{count}</span>}
                  <ChevronDown size={14} aria-hidden="true" />
                </button>
              );
            })}
          </nav>

          {group && isGroup(group) && (
            <div className="ws-mega" id="ws-mega" key={open}>
              <Panel group={group} path={here} />
            </div>
          )}
        </div>

        <div className="ws-actions">
          <NotificationBell
            items={[...server.notices, ...announcements.notices, ...notices]}
            onDismiss={(id) => {
              if (id.startsWith("srv-")) void server.dismiss(id);
              else if (!announcements.dismiss(id)) onDismiss?.(id);
            }}
          />
          <ProfileMenu area={area} roleLabel={roleLabel} links={menu} profilePage={area !== "coordinator"} />
          <button type="button" className="ws-menu-btn" aria-label={sheet ? "Close menu" : "Open menu"} aria-expanded={sheet} onClick={() => setSheet(!sheet)}>
            {sheet ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {sheet && (
        <div className="ws-sheet">
          {nav.map((item) =>
            isGroup(item) ? (
              <section key={item.label} className="ws-sheet-group">
                <h3>{item.label}</h3>
                <PageLinks pages={item.pages} path={here} />
              </section>
            ) : (
              <PageLinks key={item.to} pages={[item]} path={here} />
            ),
          )}
        </div>
      )}
    </header>
  );
}

/** One section's panel: the overview on the left, its pages on the right. */
function Panel({ group, path }: { group: NavGroup; path: string }) {
  const { summary } = group;
  return (
    <div className="ws-mega-inner">
      <aside className="ws-mega-summary">
        <span className="ws-eyebrow">{group.label}</span>
        <p>{summary.text}</p>
        {!!summary.stats?.length && (
          <dl className="ws-stats">
            {summary.stats.map((stat) => (
              <div key={stat.label} className={[stat.alert && "is-alert", typeof stat.value === "string" && "is-text"].filter(Boolean).join(" ") || undefined}>
                <dt>{stat.label}</dt>
                <dd>{stat.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {summary.action && (
          <Link to={summary.action.to} className="ws-mega-action">
            {summary.action.label} <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </aside>
      <PageLinks pages={group.pages} path={path} />
    </div>
  );
}

function PageLinks({ pages, path }: { pages: NavPage[]; path: string }) {
  return (
    <ul className="ws-links">
      {pages.map((page) => (
        <li key={page.to}>
          <Link to={page.to} className={onPage(path, page) ? "ws-link is-current" : "ws-link"} aria-current={onPage(path, page) ? "page" : undefined}>
            <span className="ws-link-icon">
              <page.icon size={19} aria-hidden="true" />
            </span>
            <span className="ws-link-text">
              <strong>{page.label}</strong>
              {page.hint && <small>{page.hint}</small>}
            </span>
            {!!page.count && <span className="ws-link-count">{page.count}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The signed-in user's unread notices from the server, refreshed on every page change. */
function useServerNotices(path: string) {
  const [items, setItems] = useState<Notice[]>([]);
  useEffect(() => {
    let live = true;
    notificationApi
      .list()
      .then((list) => {
        if (!live) return;
        setItems(
          list
            .filter((item) => !item.readAt)
            .slice(0, 20)
            .map((item) => ({
              id: `srv-${item.id}`,
              tone: "info" as const,
              title: item.title,
              detail: item.body ?? "",
              link: item.link ? { label: "Open", to: item.link } : undefined,
            })),
        );
      })
      // Notices are a convenience: a failure leaves the bell with the announcements only.
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [path]);
  const dismiss = useCallback(async (id: string) => {
    setItems((current) => current.filter((item) => item.id !== id));
    try {
      await notificationApi.read(Number(id.slice(4)));
    } catch {
      // Shown again on the next load if it could not be marked.
    }
  }, []);
  return { notices: items, dismiss };
}
