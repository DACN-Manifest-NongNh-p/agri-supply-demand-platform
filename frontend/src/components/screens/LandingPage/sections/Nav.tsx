import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown, LogOut, Menu, Settings, X } from "lucide-react";
import logoImage from "@/assets/logo.png";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import {
  getKeycloakIdentity,
  getKeycloakUsername,
  getRoleHome,
  isKeycloakAuthenticated,
  loginWithKeycloak,
  logoutFromKeycloak,
  openAccountConsole,
  registerWithKeycloak,
  type AppRole,
} from "@/lib/keycloak";
import "../styles/Nav.css";

/** What a signed-in user sees for their role: the role's name and the pages worth jumping to. */
const WORKSPACE: Record<AppRole, { label: string; pages: { label: string; to: string }[] }> = {
  SUPPLIER: {
    label: "Supplier",
    pages: [
      { label: "Dashboard", to: "/supplier" },
      { label: "Supply lots", to: "/supplier/lots" },
      { label: "Buyer demands", to: "/supplier/demands" },
      { label: "Transactions", to: "/supplier/transactions" },
    ],
  },
  BUYER: {
    label: "Buyer",
    pages: [
      { label: "Dashboard", to: "/buyer" },
      { label: "Market", to: "/buyer/market" },
      { label: "Buy orders", to: "/buyer/orders" },
      { label: "Transactions", to: "/buyer/transactions" },
    ],
  },
  COORDINATOR: {
    label: "Coordinator",
    pages: [
      { label: "Overview", to: "/coordinator" },
      { label: "Profiles to review", to: "/coordinator/verification/profiles" },
    ],
  },
  ADMIN: { label: "Admin", pages: [{ label: "Admin console", to: "/admin" }] },
};

function useAccount() {
  const authenticated = isKeycloakAuthenticated();
  const identity = getKeycloakIdentity();
  const username = getKeycloakUsername();
  const home = getRoleHome();
  const name: string = identity.name || username;
  // First and last word, as the workspace avatar shows them ("Huynh Minh Tien" → "HT").
  const words = name.split(/\s+/).filter(Boolean);
  const initials = (words.length > 1 ? [words[0], words[words.length - 1]] : words).map((part) => part[0]?.toUpperCase()).join("") || "?";
  return { authenticated, name, email: identity.email, initials, home, workspace: home ? WORKSPACE[home.role] : null };
}

/** The signed-in user's chip: opens a menu with the account, the main pages of their workspace and log out. */
function AccountMenu({ account, onLogOut }: { account: ReturnType<typeof useAccount>; onLogOut: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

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
    <div className="nav-account" ref={ref}>
      <button type="button" className="nav-chip" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="nav-avatar" aria-hidden="true">{account.initials}</span>
        <span className="nav-chip-text">
          <strong>{account.name}</strong>
          <small>{account.workspace?.label ?? "No workspace yet"}</small>
        </span>
        <ChevronDown size={15} aria-hidden="true" className={open ? "nav-flip" : undefined} />
      </button>
      {open && (
        <div className="nav-account-panel" role="menu">
          <div className="nav-account-head">
            <span className="nav-avatar nav-avatar--lg" aria-hidden="true">{account.initials}</span>
            <span>
              <strong>{account.name}</strong>
              {account.email && <small>{account.email}</small>}
            </span>
          </div>
          {account.workspace ? (
            <ul className="nav-account-links">
              {account.workspace.pages.map((page) => (
                <li key={page.to}>
                  <Link to={page.to} role="menuitem" onClick={() => setOpen(false)}>
                    {page.label}
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="nav-account-note">Your account has no role yet. A Farmora admin assigns one.</p>
          )}
          <div className="nav-account-foot">
            <button type="button" role="menuitem" onClick={() => void openAccountConsole().catch(console.error)}>
              <Settings size={15} aria-hidden="true" /> Account settings
            </button>
            <button type="button" role="menuitem" onClick={onLogOut}>
              <LogOut size={15} aria-hidden="true" /> Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const links = [
  { label: "Home", href: "#top" },
  { label: "What it is", href: "#what" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Ways to trade", href: "#order-matching" },
];

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("logo", className)}>
      <img
        src={logoImage}
        alt="Farmora"
        className="logo-image"
      />
      Farmora
    </span> 
  );
}

export function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const account = useAccount();
  const { authenticated } = account;
  const dashboard = account.home?.path ?? null;
  const logIn = () => void loginWithKeycloak().catch(console.error);
  const signUp = () => void registerWithKeycloak().catch(console.error);
  const logOut = () => void logoutFromKeycloak().catch(console.error);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={cn("nav-header", scrolled ? "nav-header--scrolled" : "nav-header--transparent")}>
      <nav className="nav-bar">
        <a href="#top" className="nav-logo-link">
          <Logo />
        </a>

        <div className="nav-links-wrap">
          <ul className="nav-links">
            {links.map((l) => (
              <li key={l.label}>
                <a href={l.href} className="nav-link">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        <div className="nav-actions">
          {authenticated ? (
            <>
              <AccountMenu account={account} onLogOut={logOut} />
              {dashboard && (
                <Link to={dashboard} className="nav-signup nav-signup--icon">
                  Open workspace <ArrowRight size={15} aria-hidden="true" />
                </Link>
              )}
            </>
          ) : (
            <>
              <button type="button" onClick={logIn} className="nav-login">Log in</button>
              <button type="button" onClick={signUp} className="nav-signup">Sign Up</button>
            </>
          )}
        </div>

        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((v) => !v)}
          className="nav-menu-btn"
        >
          {open ? <X className="nav-menu-icon" /> : <Menu className="nav-menu-icon" />}
        </button>
      </nav>

      {open && (
        <div className="nav-mobile-panel">
          <ul className="nav-mobile-links">
            {links.map((l) => (
              <li key={l.label}>
                <a href={l.href} onClick={() => setOpen(false)} className="nav-mobile-link">
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className={`nav-mobile-actions${authenticated ? " nav-mobile-actions--authenticated" : ""}`}>
            {authenticated ? (
              <>
                <span className="nav-mobile-user">
                  <span className="nav-avatar" aria-hidden="true">{account.initials}</span>
                  <span>
                    <strong>{account.name}</strong>
                    <small>{account.workspace?.label ?? "No workspace yet"}</small>
                  </span>
                </span>
                {dashboard && (
                  <Link to={dashboard} onClick={() => setOpen(false)} className="nav-mobile-signup">
                    Open workspace
                  </Link>
                )}
                <button type="button" onClick={() => { setOpen(false); logOut(); }} className="nav-mobile-login">
                  Log out
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => { setOpen(false); logIn(); }} className="nav-mobile-login">
                  Log in
                </button>
                <button type="button" onClick={() => { setOpen(false); signUp(); }} className="nav-mobile-signup">
                  Sign Up
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}