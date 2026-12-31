import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Leaf } from "lucide-react";
import logoImage from "@/assets/logo.png";
import { loginWithKeycloak, registerWithKeycloak } from "@/lib/keycloak";
import { LanguageSwitch } from "@/components/workspace/LanguageSwitch";
import "./auth.css";
import { t } from "@/i18n";

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <section className="auth-shell" aria-label={t("auth.farmoraAccountAccess")}>
        <div className="auth-visual">
          <Link to="/" className="auth-brand" aria-label={t("auth.farmoraHome")}>
            <img src={logoImage} alt="" />
            <span>{t("common.farmora")}</span>
          </Link>
          <div className="auth-visual-copy">
            <span className="auth-kicker"><Leaf size={15} /> {t("auth.growTogether")}</span>
            <h2>{t("auth.goodThingsGrowWhenWorkTogether")}</h2>
            <p>{t("auth.onePlaceBringAgriculturalSupplyDemand")}</p>
          </div>
          <span className="auth-visual-caption">{t("auth.supplyDemandCoordination")}</span>
        </div>
        <div className="auth-content">
          <div className="mb-4 flex justify-end"><LanguageSwitch /></div>
          {children}
        </div>
      </section>
      <p className="auth-footer">{t("common.yearFarmora", { year: new Date().getFullYear() })}</p>
    </main>
  );
}

function AuthRedirectPage({ registration }: { registration: boolean }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleContinue() {
    setLoading(true);
    setError("");
    try {
      await (registration ? registerWithKeycloak() : loginWithKeycloak());
    } catch {
      setError(t("auth.keycloakUnavailableStartLocalServicesTry"));
      setLoading(false);
    }
  }

  return (
    <AuthShell>
      <div className="auth-heading">
        <span className="auth-step">{t("auth.yourFarmoraAccount")}</span>
        <h1>{registration ? t("auth.createYourAccount") : t("auth.logInToFarmora")}</h1>
        <p>{registration ? t("auth.createSecureFarmoraAccountGetStarted") : t("auth.accessFarmoraAccountContinueCoordinating")}</p>
      </div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="auth-submit" type="button" onClick={() => void handleContinue()} disabled={loading}>
        {loading ? <><span className="auth-spinner" aria-hidden="true" /> {t("auth.redirecting")}</> : registration ? t("auth.continueToRegistration") : t("auth.continueToLogin")}
        </button>
      <p className="auth-switch">
        {registration ? t("auth.alreadyHaveAnAccount") : t("auth.newToFarmora")}
        <Link to={registration ? "/login" : "/signup"}>{registration ? t("common.logIn") : t("auth.createAnAccount")}</Link>
      </p>
    </AuthShell>
  );
}

export function SignUpPage() {
  return <AuthRedirectPage registration />;
}

export function LoginPage() {
  return <AuthRedirectPage registration={false} />;
}