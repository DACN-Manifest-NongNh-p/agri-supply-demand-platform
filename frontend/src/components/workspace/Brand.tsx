import { Link } from "react-router-dom";
import logoImage from "@/assets/logo.png";
import { t } from "@/i18n";

/** Logo and name, in the menu bar and the footer. */
export function Brand({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} aria-label={label} className="flex shrink-0 items-center gap-2 rounded-full text-lg font-bold outline-none focus-visible:ring-3 focus-visible:ring-ring/60">
      <img src={logoImage} alt="" className="size-8" />
      {t("common.farmora")}
    </Link>
  );
}
