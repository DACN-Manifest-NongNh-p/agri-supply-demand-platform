// The top bar of the supplier and buyer areas: brand, one row of pages, the bell and the account menu.
// A group of several pages opens a menu (icon, name, hint), so there is only one navigation bar.
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronDown, type LucideIcon } from "lucide-react";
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
  /** One line under the name in a group's menu. */
  hint?: string;
  /** Active only on this exact path (the area's home). */
  end?: boolean;
  count?: number;
  /** Other path prefixes that belong to this page. */
  match?: string[];
};

/** A single page, or a group of pages shown as a menu. */
export type NavItem = NavPage | { label: string; pages: NavPage[] };

type Props = {
  area: "supplier" | "buyer";
  audience: Audience;
  roleLabel: string;
  nav: NavItem[];
  /** Pages reached from the account menu (identity, company…). */
  menu: { label: string; to: string; icon: LucideIcon }[];
  /** Notices of the area itself, shown under the announcements and the server's notices. */
  notices?: Notice[];
  onDismiss?: (id: string) => void;
};

const isGroup = (item: NavItem): item is { label: string; pages: NavPage[] } => "pages" in item;

function onPage(path: string, page: NavPage) {
  if (page.end) return path === page.to;
  return [page.to, ...(page.match ?? [])].some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

export function AreaTopBar({ area, audience, roleLabel, nav, menu, notices = [], onDismiss }: Props) {
  const { pathname } = useLocation();
  const announcements = useAnnouncementNotices(audience);
  const server = useServerNotices(pathname);

  return (
    <header className="ph-topbar">
      <Link to={`/${area}`} className="ph-brand">
        <img src={logoImage} alt="" />
        <span>Farmora</span>
        <em>{roleLabel}</em>
      </Link>

      <nav className="ph-nav at-nav" aria-label={`${roleLabel} pages`}>
        {nav.map((item) =>
          isGroup(item) ? (
            <NavMenu key={item.label} label={item.label} pages={item.pages} path={pathname} />
          ) : (
            <NavLink key={item.to} to={item.to} end={item.end} className={onPage(pathname, item) ? "is-active" : undefined}>
              {item.label}
              {!!item.count && (
                <span className="ph-nav-count" aria-label={`${item.count} need you`}>
                  {item.count}
                </span>
              )}
            </NavLink>
          ),
        )}
      </nav>

      <div className="ph-account">
        <NotificationBell
          items={[...server.notices, ...announcements.notices, ...notices]}
          onDismiss={(id) => {
            if (id.startsWith("srv-")) void server.dismiss(id);
            else if (!announcements.dismiss(id)) onDismiss?.(id);
          }}
        />
        <ProfileMenu area={area} roleLabel={roleLabel} links={menu} />
      </div>
    </header>
  );
}

/** A nav entry that opens the pages of its group; closes on Escape, a click outside or a choice. */
function NavMenu({ label, pages, path }: { label: string; pages: NavPage[]; path: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const active = pages.some((page) => onPage(path, page));
  const count = pages.reduce((sum, page) => sum + (page.count ?? 0), 0);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div className="bf-navmenu" ref={ref}>
      <button type="button" className={active ? "bf-navmenu-btn is-active" : "bf-navmenu-btn"} aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}>
        {label}
        {count > 0 && (
          <span className="ph-nav-count" aria-label={`${count} need you`}>
            {count}
          </span>
        )}
        <ChevronDown size={15} className={open ? "ph-flip" : undefined} aria-hidden="true" />
      </button>
      {open && (
        <div className="bf-navmenu-panel" role="menu">
          {pages.map((page) => (
            <Link key={page.to} to={page.to} role="menuitem" className={onPage(path, page) ? "bf-navmenu-item is-current" : "bf-navmenu-item"} onClick={() => setOpen(false)}>
              <span className="bf-navmenu-icon">
                <page.icon size={18} aria-hidden="true" />
              </span>
              <span className="bf-navmenu-text">
                <strong>{page.label}</strong>
                {page.hint && <small>{page.hint}</small>}
              </span>
              {!!page.count && <span className="ph-count-badge is-alert">{page.count}</span>}
            </Link>
          ))}
        </div>
      )}
    </div>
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
