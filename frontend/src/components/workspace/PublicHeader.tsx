// The menu bar of the public pages: the four public pages, the language, then sign-in or the user's account and
// workspace. On the home page the way into the workspace is in the opening block instead (LandingPage/sections/Hero).
import { useState } from "react";
import { ArrowRight, ClipboardCheck, LayoutDashboard, ListOrdered, Megaphone, Menu, Package, ShoppingBasket, Sprout, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { AccountMenu, type AccountLink } from "@/components/profile/AccountMenu";
import { ProfileMenu } from "@/components/profile/ProfileMenu";
import { Button } from "@/components/ui/button";
import { getKeycloakIdentity, getKeycloakUsername, getRoleHome, isKeycloakAuthenticated, type AppRole } from "@/lib/keycloak";
import { cn } from "@/lib/utils";
import { Brand } from "./Brand";
import { LanguageSwitch } from "./LanguageSwitch";
import { useMenuBar } from "./useMenuBar";
import { t, translated } from "@/i18n";

/** What a signed-in user sees for their role: the role's name and the pages worth jumping to. */
const WORKSPACE: Record<AppRole, { label: string; pages: AccountLink[] }> = translated(() => ({
  SUPPLIER: {
    label: t("common.supplier"),
    pages: [
      { label: t("common.dashboard"), to: "/supplier", icon: LayoutDashboard },
      { label: t("common.supplyLots"), to: "/supplier/lots", icon: Package },
      { label: t("common.buyerDemands"), to: "/supplier/demands", icon: Megaphone },
      { label: t("common.transactions"), to: "/supplier/transactions", icon: ShoppingBasket },
    ],
  },
  BUYER: {
    label: t("common.buyer"),
    pages: [
      { label: t("common.dashboard"), to: "/buyer", icon: LayoutDashboard },
      { label: t("common.market"), to: "/buyer/market", icon: Sprout },
      { label: t("common.buyOrders"), to: "/buyer/orders", icon: ListOrdered },
      { label: t("common.transactions"), to: "/buyer/transactions", icon: ShoppingBasket },
    ],
  },
  COORDINATOR: {
    label: t("common.coordinator"),
    pages: [
      { label: t("common.overview"), to: "/coordinator", icon: LayoutDashboard },
      { label: t("landing.navigation.profilesToReview"), to: "/coordinator/verification", icon: ClipboardCheck },
    ],
  },
  ADMIN: { label: t("landing.navigation.admin"), pages: [{ label: t("landing.navigation.adminConsole"), to: "/admin", icon: LayoutDashboard }] },
}));

const HOW = "/#how-it-works";
/** The policies page is one item on the bar for both terms and privacy. */
const LINKS = translated(() => [
  { label: t("common.home"), to: "/" },
  { label: t("common.howItWorks"), to: HOW },
  { label: t("landing.navigation.guide"), to: "/guide" },
  { label: t("landing.navigation.policies"), to: "/terms" },
]);

function currentLink(pathname: string, hash: string) {
  if (pathname === "/") return hash === "#how-it-works" ? HOW : "/";
  return pathname === "/privacy" ? "/terms" : pathname;
}

const LINK = "flex h-control items-center rounded-full border border-transparent px-2.5 text-base font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/60";

/** overPhoto: the page opens with a photo that runs under the glass of the bar. */
export function PublicHeader({ overPhoto }: { overPhoto?: boolean }) {
  const [open, setOpen] = useState(false);
  const { pathname, hash } = useLocation();
  const { bar, compact, merged } = useMenuBar(pathname);
  const authenticated = isKeycloakAuthenticated();
  const home = getRoleHome();
  const workspace = home ? WORKSPACE[home.role] : null;
  const current = currentLink(pathname, hash);
  const workspaceLink = overPhoto ? null : home;
  const links = LINKS.map(({ label, to }) => (
    <Link key={to} to={to} aria-current={current === to ? "page" : undefined} className={cn(LINK, current === to && "border-current font-semibold text-foreground")} onClick={() => setOpen(false)}>
      {label}
    </Link>
  ));

  return (
    <header ref={bar} data-nav-chrome data-merged={(merged && !open) || undefined} className={cn("band glass inset-x-0 top-0 z-50", overPhoto ? "fixed" : "sticky")}>
      <div className="mx-auto flex h-14 max-w-[78rem] items-center gap-2 px-4 xl:grid xl:grid-cols-[1fr_auto_1fr]">
        <Brand to="/" label={t("common.farmoraHomePage")} compact={compact} />
        <nav aria-label={t("landing.navigation.main")} className="flex items-center gap-1 max-xl:hidden">
          {links}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          {/* Signed in, the language is in the account menu. */}
          {!authenticated && <LanguageSwitch className="max-xl:hidden" />}
          {authenticated ? (
            <>
              {workspaceLink && (
                <Button className="max-sm:hidden" asChild>
                  <Link to={workspaceLink.path}>
                    {t("landing.navigation.openWorkspace")} <ArrowRight />
                  </Link>
                </Button>
              )}
              {home && workspace ? (
                // The same menu as in the workspace: organisation, name and photo from the profile on the server.
                <ProfileMenu area={home.role.toLowerCase() as Lowercase<AppRole>} roleLabel={workspace.label} links={workspace.pages} />
              ) : (
                <AccountMenu
                  name={getKeycloakIdentity().name || getKeycloakUsername()}
                  org={t("landing.navigation.noWorkspaceYet")}
                  email={getKeycloakIdentity().email}
                  note={t("landing.navigation.accountNoRoleYetFarmoraAdmin")}
                />
              )}
            </>
          ) : (
            <>
              <Button variant="ghost" className="max-[26rem]:hidden max-sm:px-2" asChild>
                <Link to="/login">{t("common.logIn")}</Link>
              </Button>
              <Button className="max-sm:px-3" asChild>
                <Link to="/signup">{t("landing.navigation.signUpNow")}</Link>
              </Button>
            </>
          )}
          <Button variant="ghost" size="icon" className="xl:hidden" aria-label={open ? t("landing.navigation.closeMenu") : t("landing.navigation.openMenu")} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>
      {open && (
        <nav aria-label={t("landing.navigation.main")} className="grid justify-items-start border-t p-2 xl:hidden">
          {links}
          {workspaceLink && (
            <Link to={workspaceLink.path} className={cn(LINK, "text-primary sm:hidden")}>
              {t("landing.navigation.openWorkspace")}
            </Link>
          )}
          {!authenticated && (
            <>
              <Link to="/login" className={cn(LINK, "min-[26rem]:hidden")}>
                {t("common.logIn")}
              </Link>
              <LanguageSwitch className="mt-1" />
            </>
          )}
        </nav>
      )}
    </header>
  );
}
