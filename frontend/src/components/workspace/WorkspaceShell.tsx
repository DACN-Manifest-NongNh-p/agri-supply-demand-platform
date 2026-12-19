// The frame of the supplier, buyer and coordinator areas. The header holds the shared groups of the area (Overview, Supply,
// Sales…); the sidebar lists the management pages of the group you are in. Notices from the server (SRD02-FR-50)
// join the announcements under the bell.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { Wordmark } from "@/components/brand/Wordmark";
import { NotificationBell, type Notice } from "@/components/notifications/NotificationBell";
import { useAnnouncementNotices } from "@/components/notifications/announcements";
import { ProfileMenu } from "@/components/profile/ProfileMenu";
import { notificationApi } from "@/lib/supply/api";
import type { Audience } from "@/lib/site";
import type { TopBarStatus } from "./WorkspaceTopBar";
import "./workspace-topbar.css";
import "./workspace-shell.css";

export type ShellPage = {
  label: string;
  to: string;
  icon: LucideIcon;
  /** Active only on this exact path (the area's home). */
  end?: boolean;
  count?: number;
  /** Other path prefixes that belong to this page. */
  match?: string[];
};

export type ShellSection = { id: string; label: string; icon: LucideIcon; description?: string; pages: ShellPage[] };

type Props = {
  area: "supplier" | "buyer" | "coordinator";
  audience: Audience;
  roleLabel: string;
  sections: ShellSection[];
  menu: { label: string; to: string; icon: LucideIcon }[];
  status?: TopBarStatus | null;
  notices?: Notice[];
  /** Shown above every page, e.g. the verification gate. */
  banner?: ReactNode;
  children: ReactNode;
};

function matches(path: string, page: ShellPage) {
  const prefixes = [page.to, ...(page.match ?? [])];
  return prefixes.some((prefix) => (page.end && prefix === page.to ? path === prefix : path === prefix || path.startsWith(`${prefix}/`)));
}

/** The page the path belongs to: the longest matching prefix wins. */
function currentPage(path: string, sections: ShellSection[]) {
  let best: { section: ShellSection; page: ShellPage; length: number } | null = null;
  for (const section of sections) {
    for (const page of section.pages) {
      if (!matches(path, page)) continue;
      const length = Math.max(page.to.length, ...(page.match ?? []).filter((prefix) => path.startsWith(prefix)).map((prefix) => prefix.length));
      if (!best || length > best.length) best = { section, page, length };
    }
  }
  return best;
}

export function WorkspaceShell({ area, audience, roleLabel, sections, menu, status, notices = [], banner, children }: Props) {
  const location = useLocation();
  const announcements = useAnnouncementNotices(audience);
  const server = useServerNotices(location.pathname);
  const current = useMemo(() => currentPage(location.pathname, sections), [location.pathname, sections]);
  const section = current?.section ?? sections[0];

  return (
    <>
      <header className="ph-topbar wt-bar ws-header">
        <Link to={`/${area}`} className="wt-brand" aria-label="Farmora home">
          <Wordmark size="sm" />
        </Link>

        <nav className="ws-sections" aria-label="Areas of work">
          {sections.map((item) => {
            const count = item.pages.reduce((sum, page) => sum + (page.count ?? 0), 0);
            return (
              <Link key={item.id} to={item.pages[0].to} className={item.id === section.id ? "ws-section is-active" : "ws-section"} aria-current={item.id === section.id ? "true" : undefined}>
                <item.icon size={16} aria-hidden="true" />
                {item.label}
                {count > 0 && <span className="wt-count">{count}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="wt-right">
          {status && (
            <Link to={status.to} className={`wt-status is-${status.tone}`}>
              <span className="wt-status-dot" aria-hidden="true" />
              <span className="wt-status-text">
                <small>{status.label}</small>
                <strong>{status.value}</strong>
              </span>
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          )}
          <NotificationBell
            items={[...server.notices, ...announcements.notices, ...notices]}
            onDismiss={(id) => {
              if (id.startsWith("srv-")) void server.dismiss(id);
              else void announcements.dismiss(id);
            }}
          />
          <ProfileMenu area={area} roleLabel={roleLabel} links={menu} profilePage={area !== "coordinator"} />
        </div>
      </header>

      <div className="ws-body">
        <aside className="ws-side" aria-label={`${section.label} pages`}>
          <div className="ws-side-head">
            <section.icon size={18} aria-hidden="true" />
            <div>
              <strong>{section.label}</strong>
              {section.description && <small>{section.description}</small>}
            </div>
          </div>
          <nav className="ws-side-nav">
            {section.pages.map((page) => (
              <NavLink
                key={page.to}
                to={page.to}
                end={page.end}
                className={() => (current?.page === page ? "ws-side-link is-active" : "ws-side-link")}
                aria-current={current?.page === page ? "page" : undefined}
              >
                <page.icon size={17} strokeWidth={1.8} aria-hidden="true" />
                <span>{page.label}</span>
                {!!page.count && <em>{page.count}</em>}
              </NavLink>
            ))}
          </nav>
        </aside>
        <div className="ws-content">
          {banner}
          {children}
        </div>
      </div>
    </>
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
