import { SiteFooter } from "./SiteFooter";
import { t, translated } from "@/i18n";

const LINKS = translated(() => [
  { label: t("common.home"), to: "/" },
  { label: t("common.howItWorks"), to: "/#how-it-works" },
  { label: t("landing.navigation.guide"), to: "/guide" },
  { label: t("landing.navigation.terms"), to: "/terms" },
  { label: t("landing.navigation.privacy"), to: "/privacy" },
]);

/** The footer of the public pages. */
export const PublicFooter = () => <SiteFooter home="/" links={LINKS} />;
