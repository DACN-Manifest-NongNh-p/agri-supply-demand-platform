// The menu bar, footer and chat corner of every signed-in area, around the page itself.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import { ChatDock, MessagesButton } from "@/components/messages/ChatDock";
import { NotificationBell, type Notice } from "@/components/notifications/NotificationBell";
import { useAnnouncementNotices } from "@/components/notifications/announcements";
import { AccountMenu } from "@/components/profile/AccountMenu";
import { ProfileMenu } from "@/components/profile/ProfileMenu";
import { getKeycloakUsername, isKeycloakAuthenticated } from "@/lib/keycloak";
import { notificationApi } from "@/lib/supply/api";
import type { Audience } from "@/lib/site";
import { cn } from "@/lib/utils";
import { AreaHeader } from "./AreaHeader";
import { footerLinks, type NavItem } from "./nav";
import { SiteFooter } from "./SiteFooter";
import { t } from "@/i18n";

type Props = {
  area: "supplier" | "buyer" | "coordinator" | "admin";
  /** Whose announcements to show; the admin area writes them and shows none. */
  audience?: Audience;
  roleLabel: string;
  nav: NavItem[];
  /** Pages reached from the account menu (identity, company…). */
  menu?: { label: string; to: string; icon: LucideIcon }[];
  /** Notices of the area itself, shown under the announcements and the server's notices. */
  notices?: Notice[];
  onDismiss?: (id: string) => void;
  /** The business the user acts for; with it the area has messages. */
  self?: string;
  /** Banners and the page. */
  children: ReactNode;
};

export function AreaShell({ area, audience, roleLabel, nav, menu = [], notices = [], onDismiss, self, children }: Props) {
  const { pathname } = useLocation();
  const announcements = useAnnouncementNotices(audience);
  const server = useServerNotices(pathname);
  const chat = self && (area === "supplier" || area === "buyer") ? { area, self } : null;

  return (
    <>
      <AreaHeader
        label={t("workspace.roleLabelWorkspace", { roleLabel })}
        nav={nav}
        actions={
          <>
            {chat && <MessagesButton {...chat} />}
            <NotificationBell
              items={[...server.notices, ...announcements.notices, ...notices]}
              onDismiss={(id) => {
                if (id.startsWith("srv-")) void server.dismiss(id);
                else if (!announcements.dismiss(id)) onDismiss?.(id);
              }}
            />
            {area === "admin" ? (
              <AccountMenu name={isKeycloakAuthenticated() ? getKeycloakUsername() : t("admin.navigation.farmoraAdmin")} org={roleLabel} darkMode />
            ) : (
              <ProfileMenu area={area} roleLabel={roleLabel} links={menu} profilePage={area !== "coordinator"} />
            )}
          </>
        }
      />
      <div id="content" className={cn("flex-1", area === "admin" && "co-content")}>
        {children}
      </div>
      <SiteFooter home={`/${area}`} links={footerLinks(nav)} bottomMenu />
      {chat && <ChatDock {...chat} />}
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
              link: item.link ? { label: t("common.view"), to: item.link } : undefined,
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
