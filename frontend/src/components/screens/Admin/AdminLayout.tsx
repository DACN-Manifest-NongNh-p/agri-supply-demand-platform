import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Award, BookOpen, Bot, FolderOpen, LayoutGrid, LibraryBig, LockKeyhole, Ruler, ScrollText, Sprout, UserCog, Users } from "lucide-react";
import { useSite } from "@/lib/site";
import type { Notice } from "@/components/notifications/NotificationBell";
import { AreaShell } from "@/components/workspace/AreaShell";
import type { NavItem } from "@/components/workspace/nav";
import { useDarkSupport, useTheme } from "@/lib/theme";
import "@/styles/workspace.css";
import "../Buyer/styles/Buyer.css";
import "../Coordinator/styles/Coordinator.css";
import "@/styles/flat-surfaces.css";
import "./styles/Admin.css";
import { t, translated } from "@/i18n";

const NAV: NavItem[] = translated(() => [
  { label: t("common.overview"), to: "/admin", end: true, icon: LayoutGrid },
  {
    label: t("admin.navigation.catalog"),
    icon: LibraryBig,
    pages: [
      { label: t("admin.navigation.products"), to: "/admin/products", icon: Sprout },
      { label: t("admin.navigation.quality"), to: "/admin/quality", icon: Award },
      { label: t("admin.navigation.units"), to: "/admin/units", icon: Ruler },
    ],
  },
  {
    label: t("admin.navigation.accounts"),
    icon: Users,
    pages: [
      { label: t("admin.navigation.customers"), to: "/admin/users", icon: Users },
      { label: t("admin.navigation.staff"), to: "/admin/staff", icon: UserCog },
    ],
  },
  {
    label: t("admin.navigation.documents"),
    short: t("admin.navigation.documentsShort"),
    icon: FolderOpen,
    pages: [
      { label: t("admin.navigation.guides"), to: "/admin/guides", icon: BookOpen },
      { label: t("admin.navigation.termsRules"), to: "/admin/terms", icon: ScrollText },
      { label: t("admin.navigation.privacy"), to: "/admin/privacy", icon: LockKeyhole },
      { label: t("admin.navigation.knowledge"), to: "/admin/knowledge", icon: Bot },
    ],
  },
]);

/** Shell for /admin: where an administrator manages the catalogs, the accounts and the public documents. */
export default function AdminLayout() {
  useDarkSupport();
  const { theme } = useTheme();
  const site = useSite();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  // The one thing that needs the admin's attention: the site running on built-in defaults.
  const notices: Notice[] =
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
      <AreaShell area="admin" roleLabel={t("common.administrator")} nav={NAV} notices={notices}>
        <Outlet />
      </AreaShell>
    </div>
  );
}
