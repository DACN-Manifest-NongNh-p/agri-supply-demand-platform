import { useEffect, type ReactNode } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { ArrowRight, Lock, LogOut } from "lucide-react";
import logoImage from "@/assets/logo.png";
import {
  getKeycloakUsername,
  getRoleHome,
  getRoleHomePath,
  hasRole,
  isKeycloakAuthenticated,
  loginWithKeycloak,
  logoutFromKeycloak,
  type AppRole,
} from "@/lib/keycloak";
import "./auth-routing.css";
import { t } from "@/i18n";

/** Only same-app paths are allowed after login; anything else (other origins, "//host") is ignored. */
function safeReturnPath(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
}

/**
 * Landing point after Keycloak login or registration (redirect URI `/auth/callback`).
 * Goes back to the page the user wanted, otherwise to the home page for their role.
 * Keycloak finishes the code exchange during `initializeKeycloak()` in main.tsx, before this renders.
 */
export function AuthCallback() {
  const [searchParams] = useSearchParams();
  if (!isKeycloakAuthenticated()) return <Navigate to="/" replace />;
  const target = safeReturnPath(searchParams.get("returnTo")) ?? getRoleHomePath() ?? "/";
  return <Navigate to={target} replace />;
}

/** TEMPORARY, for UI review only: `VITE_AUTH_BYPASS=true npm run dev` opens every area without signing in. Never active in a build. */
const AUTH_BYPASS = import.meta.env.DEV && import.meta.env.VITE_AUTH_BYPASS === "true";

/** Sends anonymous visitors to Keycloak and back; shows a no-access page for the wrong role. */
export function RequireRole({ role, children }: { role: AppRole; children: ReactNode }) {
  const location = useLocation();
  const authenticated = AUTH_BYPASS || isKeycloakAuthenticated();
  const returnTo = `${location.pathname}${location.search}${location.hash}`;

  useEffect(() => {
    if (!authenticated) void loginWithKeycloak(returnTo).catch(console.error);
  }, [authenticated, returnTo]);

  if (!authenticated) {
    return <main className="access-page"><p className="access-muted">{t("auth.redirectingToSignIn")}</p></main>;
  }
  if (!AUTH_BYPASS && !hasRole(role)) return <NoAccess role={role} />;
  return <>{children}</>;
}

const AUDIENCE: Record<AppRole, string> = {
  BUYER: t("common.buyersInline"),
  SUPPLIER: t("common.suppliersInline"),
  COORDINATOR: t("auth.coordinators"),
  ADMIN: t("auth.administrators"),
};

/** How a role is named in a sentence ("a buyer account"). */
const ACCOUNT: Record<AppRole, string> = {
  BUYER: t("common.buyer"),
  SUPPLIER: t("common.supplier"),
  COORDINATOR: t("common.coordinator"),
  ADMIN: t("common.administrator"),
};

function NoAccess({ role }: { role: AppRole }) {
  const home = getRoleHome();
  const username = getKeycloakUsername();

  return (
    <main className="access-page">
      <section className="access-card" aria-labelledby="no-access-title">
        <div className="access-visual" aria-hidden="true">
          <span className="access-brand">
            <img src={logoImage} alt="" />
            {t("common.farmora")}
          </span>
          <p>{t("auth.freshProduceMatchedFarmDock")}</p>
        </div>

        <div className="access-body">
          <span className="access-tag">
            <Lock size={13} aria-hidden="true" /> {t("auth.accountArea", { account: ACCOUNT[role] })}
          </span>
          <h1 id="no-access-title">{t("auth.thisAreaIsFor", { audience: AUDIENCE[role] })}</h1>

          <div className="access-account">
            <span className="access-avatar" aria-hidden="true">
              {(username || "?").charAt(0).toUpperCase()}
            </span>
            <span>
              <strong>{username || t("auth.signedIn")}</strong>
              <small>{home ? t("auth.account", { account: ACCOUNT[home.role] }) : t("auth.noRoleOwnAreaYet")}</small>
            </span>
          </div>

          <p className="access-muted">
            {home
              ? t("auth.accountOpensPagesUsePagesSign", { account: ACCOUNT[home.role].toLowerCase(), audience: AUDIENCE[role], requiredAccount: ACCOUNT[role].toLowerCase() })
              : t("auth.usePagesSignAccount", { audience: AUDIENCE[role], account: ACCOUNT[role].toLowerCase() })}
          </p>

          <div className="access-actions">
            <Link to={home?.path ?? "/"} className="access-btn access-btn--primary">
              {home ? t("auth.goToDashboard", { account: ACCOUNT[home.role] }) : t("common.backToHome")}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <button type="button" className="access-btn" onClick={() => void logoutFromKeycloak()}>
              <LogOut size={15} aria-hidden="true" /> {t("auth.switchAccount")}
            </button>
          </div>

          <p className="access-foot">
            {t("auth.shouldAccountRoleAskFarmoraAdministrator")}
            {home && (
              <>
                {" "}
                <Link to="/">{t("auth.farmoraHome")}</Link>
              </>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
