import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Boxes, FileText, House, Megaphone, SlidersHorizontal, Users } from "lucide-react";
import { useSite } from "@/lib/site";
import { NotificationBell, type Notice } from "@/components/notifications/NotificationBell";
import { AccountMenu } from "@/components/profile/AccountMenu";
import { AreaHeader } from "@/components/workspace/AreaHeader";
import { footerLinks, type NavItem } from "@/components/workspace/nav";
import { SiteFooter } from "@/components/workspace/SiteFooter";
import { getKeycloakUsername, isKeycloakAuthenticated } from "@/lib/keycloak";
import { useDarkSupport, useTheme } from "@/lib/theme";
import "@/styles/workspace.css";
import "../Buyer/styles/Buyer.css";
import "../Coordinator/styles/Coordinator.css";
import "@/styles/flat-surfaces.css";
import "./styles/Admin.css";
import { t } from "@/i18n";

const NAV: NavItem[] = [
  { label: t("common.overview"), to: "/admin", end: true, icon: House },
  { label: t("admin.common.siteContent"), short: t("admin.navigation.content"), to: "/admin/content", icon: FileText },
  { label: t("common.announcements"), short: t("admin.navigation.notices"), to: "/admin/announcements", icon: Megaphone },
  { label: t("admin.common.operatingRules"), short: t("admin.navigation.rules"), to: "/admin/rules", icon: SlidersHorizontal },
  { label: t("common.products"), to: "/admin/products", icon: Boxes },
  { label: t("admin.common.users"), to: "/admin/users", icon: Users },
];

/** Shell for /admin: where an administrator changes what the site says and how it behaves, without a release. */
export default function AdminLayout() {
  useDarkSupport();
  const { theme } = useTheme();
  const site = useSite();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  // The one thing that needs the admin's attention: the site running on built-in defaults.
  const notifications: Notice[] =
    site.source === "api"
      ? []
      : [
          {
            id: "api-offline",
            tone: "urgent",
            title: t("admin.navigation.farmoraApiNotReachable"),
            detail: t("admin.navigation.siteShowingBuiltDefaultsNothingSaved"),
            link: { label: t("common.overview"), to: "/admin" },
          },
        ];

  return (
    <div className="producer-home coordinator-area admin-area flex min-h-svh flex-col" id="top" data-theme={theme}>
      <AreaHeader
        label={t("admin.navigation.administratorWorkspace")}
        nav={NAV}
        actions={
          <>
            <NotificationBell items={notifications} />
            <AccountMenu name={isKeycloakAuthenticated() ? getKeycloakUsername() : t("admin.navigation.farmoraAdmin")} org={t("common.administrator")} darkMode />
          </>
        }
      />
      <div id="content" className="co-content flex-1">
        <Outlet />
      </div>
      <SiteFooter home="/admin" links={footerLinks(NAV)} bottomMenu />
    </div>
  );
}
