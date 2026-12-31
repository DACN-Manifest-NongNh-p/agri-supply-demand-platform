// The landing page's menu bar: the same bar as the signed-in areas, over the opening photo until the page is scrolled.
import { useState } from "react";
import { ArrowRight, ClipboardCheck, LayoutDashboard, ListOrdered, Megaphone, Menu, Package, ShoppingBasket, Sprout, X } from "lucide-react";
import { Link } from "react-router-dom";
import { AccountMenu, type AccountLink } from "@/components/profile/AccountMenu";
import { Button } from "@/components/ui/button";
import { Brand } from "@/components/workspace/Brand";
import { LanguageSwitch } from "@/components/workspace/LanguageSwitch";
import { useScrolled } from "@/components/workspace/useScrolled";
import { getKeycloakIdentity, getKeycloakUsername, getRoleHome, isKeycloakAuthenticated, loginWithKeycloak, registerWithKeycloak, type AppRole } from "@/lib/keycloak";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** What a signed-in user sees for their role: the role's name and the pages worth jumping to. */
const WORKSPACE: Record<AppRole, { label: string; pages: AccountLink[] }> = {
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
      { label: t("landing.navigation.profilesToReview"), to: "/coordinator/verification/profiles", icon: ClipboardCheck },
    ],
  },
  ADMIN: { label: t("landing.navigation.admin"), pages: [{ label: t("landing.navigation.adminConsole"), to: "/admin", icon: LayoutDashboard }] },
};

const LINKS = [
  { label: t("common.home"), href: "#top" },
  { label: t("landing.navigation.whatItIs"), href: "#what" },
  { label: t("common.howItWorks"), href: "#how-it-works" },
  { label: t("landing.navigation.waysToTrade"), href: "#order-matching" },
];

const LINK = "flex h-control items-center rounded-full px-3.5 text-base font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/60 md:max-lg:px-2.5";

export function Nav() {
  const [open, setOpen] = useState(false);
  const scrolled = useScrolled("/");
  const authenticated = isKeycloakAuthenticated();
  const home = getRoleHome();
  const workspace = home ? WORKSPACE[home.role] : null;
  const logIn = () => void loginWithKeycloak().catch(console.error);
  const signUp = () => void registerWithKeycloak().catch(console.error);

  return (
    <header className={cn("nav-header band fixed inset-x-0 top-0 z-50 transition-colors duration-300", scrolled && "band-scrolled", !scrolled && !open && "bg-transparent!")}>
      <div className="mx-auto flex h-14 max-w-[78rem] items-center gap-6 px-4 max-lg:gap-2">
        <Brand to="/" label={t("common.farmoraHomePage")} />
        <nav aria-label={t("landing.navigation.main")} className="flex flex-1 items-center gap-1 max-md:hidden">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className={LINK}>
              {link.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2 max-md:ml-auto max-sm:gap-1">
          <LanguageSwitch className={authenticated ? "max-xl:hidden" : "max-md:hidden"} />
          {authenticated ? (
            <>
              {home && (
                <Button className="max-sm:hidden" asChild>
                  <Link to={home.path}>
                    {t("landing.navigation.openWorkspace")} <ArrowRight />
                  </Link>
                </Button>
              )}
              <AccountMenu
                name={getKeycloakIdentity().name || getKeycloakUsername()}
                org={workspace?.label ?? t("landing.navigation.noWorkspaceYet")}
                email={getKeycloakIdentity().email}
                links={workspace?.pages}
                note={workspace ? undefined : t("landing.navigation.accountNoRoleYetFarmoraAdmin")}
              />
            </>
          ) : (
            <>
              <Button variant="ghost" className="max-sm:px-2" onClick={logIn}>
                {t("common.logIn")}
              </Button>
              <Button onClick={signUp}>{t("landing.navigation.signUp")}</Button>
            </>
          )}
          <Button variant="ghost" size="icon" className="md:hidden" aria-label={open ? t("landing.navigation.closeMenu") : t("landing.navigation.openMenu")} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </Button>
        </div>
      </div>
      {open && (
        <nav aria-label={t("landing.navigation.main")} className="border-t p-2 md:hidden">
          {LINKS.map((link) => (
            <a key={link.href} href={link.href} className={LINK} onClick={() => setOpen(false)}>
              {link.label}
            </a>
          ))}
          {home && (
            <Link to={home.path} className={cn(LINK, "text-primary")}>
              {t("landing.navigation.openWorkspace")}
            </Link>
          )}
          {!authenticated && <LanguageSwitch className="mt-1" />}
        </nav>
      )}
    </header>
  );
}
