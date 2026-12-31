// The avatar on the right of the menu bar, with the organisation and name beside it on wide screens. Opens a menu
// with the account's pages, the light/dark switch where an area supports it, and log out.
import type { ReactNode } from "react";
import { KeyRound, LogOut, Moon, RotateCcw, Sun, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LanguageItems } from "@/components/workspace/LanguageSwitch";
import { isKeycloakAuthenticated, logoutFromKeycloak, openAccountConsole } from "@/lib/keycloak";
import { resetDemoData } from "@/lib/persist";
import { useTheme } from "@/lib/theme";
import { Avatar } from "./Avatar";
import { t } from "@/i18n";

export type AccountLink = { label: string; to: string; icon: LucideIcon };

type Props = {
  name: string;
  /** The farm, company or role the person acts for. */
  org: string;
  email?: string;
  photo?: string | null;
  links?: AccountLink[];
  /** Offer the dark background. */
  darkMode?: boolean;
  /** Offer to put the demo data of this browser back. */
  demoReset?: boolean;
  /** Shown under the name instead of the links (an account without a workspace). */
  note?: ReactNode;
};

export function AccountMenu({ name, org, email, photo = null, links = [], darkMode, demoReset, note }: Props) {
  const authenticated = isKeycloakAuthenticated();
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger aria-label={t("profile.accountMenuFor", { name })} className="flex max-w-56 items-center gap-2 rounded-full p-1 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/60 aria-expanded:bg-accent lg:pr-3">
        <Avatar name={name} photo={photo} />
        <span className="min-w-0 max-lg:hidden">
          <span className="block truncate text-sm font-medium">{org}</span>
          <span className="block truncate text-xs text-muted-foreground">{name}</span>
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <div className="px-2 py-2">
          <p className="font-semibold">{name}</p>
          <p className="text-sm text-muted-foreground">{org}</p>
          {email && <p className="truncate text-sm text-muted-foreground">{email}</p>}
        </div>
        {note && <p className="px-2 pb-2 text-sm text-muted-foreground">{note}</p>}
        {links.length > 0 && <DropdownMenuSeparator />}
        {links.map(({ label, to, icon: Icon }) => (
          <DropdownMenuItem key={to} asChild>
            <Link to={to}>
              <Icon /> {label}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator className="xl:hidden" />
        <LanguageItems className="xl:hidden" />
        {(authenticated || darkMode || demoReset) && <DropdownMenuSeparator />}
        {authenticated && (
          <DropdownMenuItem onSelect={() => void openAccountConsole().catch(console.error)}>
            <KeyRound /> {t("profile.passwordSecurity")}
          </DropdownMenuItem>
        )}
        {darkMode && (
          <DropdownMenuItem onSelect={() => setTheme(theme === "dark" ? "light" : "dark")}>
            {theme === "dark" ? <Sun /> : <Moon />} {theme === "dark" ? t("profile.lightBackground") : t("profile.darkBackground")}
          </DropdownMenuItem>
        )}
        {demoReset && (
          <DropdownMenuItem
            onSelect={() => {
              if (!window.confirm(t("profile.resetDemoEverySupplierBuyerVerification"))) return;
              resetDemoData();
              window.location.reload();
            }}
          >
            <RotateCcw /> {t("profile.resetDemoData")}
          </DropdownMenuItem>
        )}
        {authenticated && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void logoutFromKeycloak().catch(console.error)}>
              <LogOut /> {t("profile.logOut")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
