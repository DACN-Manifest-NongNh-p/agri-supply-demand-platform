import { useEffect, useState, type ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import authPhoto from "@/assets/auth-pic.jpg";
import { Logo } from "@/components/workspace/Logo";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { t } from "@/i18n";
import { checkKeycloakReachable, getRoleHomePath, isKeycloakAuthenticated, loginWithKeycloak, registerWithKeycloak } from "@/lib/keycloak";

/** The same two-column frame as the Keycloak pages (docker/keycloak/themes/farmora), so the change of page is not noticed. */
function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-4 md:px-6 md:py-8">
      <section className="grid w-full max-w-260 flex-1 md:min-h-155 md:flex-none md:grid-cols-[45%_1fr] md:overflow-hidden md:rounded-xl md:border md:bg-card md:shadow-lg" aria-label={t("auth.farmoraAccountAccess")}>
        <div className="dark relative hidden p-7 md:block">
          <img src={authPhoto} alt="" className="absolute inset-0 size-full object-cover" />
          <span aria-hidden className="absolute inset-0 bg-linear-to-b from-background/80 to-transparent to-50%" />
          <Logo className="logo-large relative" />
        </div>
        <div className="flex flex-col md:px-14 md:py-7">
          <Link to="/" className="inline-flex h-control w-fit items-center gap-2 font-medium hover:underline"><ArrowLeft className="size-4.5" aria-hidden /> {t("common.home")}</Link>
          <div className="flex flex-1 flex-col items-start justify-center gap-3">{children}</div>
        </div>
      </section>
      <p className="text-sm text-muted-foreground">{t("common.yearFarmora", { year: new Date().getFullYear() })}</p>
    </main>
  );
}

/** `/signup` and `/login` only send the visitor on to Keycloak; the page is seen while waiting or when Keycloak cannot be reached. */
function AuthRedirectPage({ registration }: { registration: boolean }) {
  const [failed, setFailed] = useState(false);
  const signedIn = isKeycloakAuthenticated();

  useEffect(() => {
    if (signedIn || failed) return;
    checkKeycloakReachable()
      .then(() => (registration ? registerWithKeycloak() : loginWithKeycloak()))
      .catch(() => setFailed(true));
  }, [registration, signedIn, failed]);

  if (signedIn) return <Navigate to={getRoleHomePath() ?? "/"} replace />;

  return (
    <AuthShell>
      {failed ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          <h1 className="title m-0 text-3xl">{registration ? t("auth.signUpUnavailable") : t("auth.loginUnavailable")}</h1>
          <p className="text-muted-foreground">{t("auth.checkConnectionTryAgain")}</p>
          <Button onClick={() => setFailed(false)}>{t("auth.tryAgain")}</Button>
        </div>
      ) : (
        <p className="flex items-center gap-2" role="status"><Spinner aria-hidden /> {t("auth.redirecting")}</p>
      )}
    </AuthShell>
  );
}

export function SignUpPage() {
  return <AuthRedirectPage registration />;
}

export function LoginPage() {
  return <AuthRedirectPage registration={false} />;
}
