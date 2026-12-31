import { useEffect, useState } from "react";
import { ArrowRight, Boxes, ExternalLink, FileText, Megaphone, SlidersHorizontal, type LucideIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { getPublic } from "@/lib/api";
import { useSite } from "@/lib/site";
import { CONTENT_FIELDS } from "@/lib/siteContent";
import { stageOf, useFulfilmentState } from "@/lib/fulfilmentStore";
import { useBuyerData } from "../Buyer/model/store";
import { KEYCLOAK_CONSOLE } from "./data/adminApi";
import { t } from "@/i18n";

type Tile = { icon: LucideIcon; label: string; value: string; note: string; to: string };

/** What the admin manages, how far it is from the defaults, and the platform at a glance. */
export default function AdminHome() {
  const site = useSite();
  const { records, cases } = useFulfilmentState();
  const buyer = useBuyerData();
  const [health, setHealth] = useState<"checking" | "up" | "down">("checking");

  useEffect(() => {
    let cancelled = false;
    getPublic<{ status: string }>("api/health")
      .then((result) => !cancelled && setHealth(result.status === "UP" ? "up" : "down"))
      .catch(() => !cancelled && setHealth("down"));
    return () => {
      cancelled = true;
    };
  }, []);

  const changedTexts = CONTENT_FIELDS.filter((field) => site.content[field.key] !== undefined).length;
  const changedRules = site.rules.filter((rule) => rule.value !== rule.defaultValue).length;
  const tiles: Tile[] = [
    { icon: FileText, label: t("admin.common.siteContent"), value: `${changedTexts}/${CONTENT_FIELDS.length}`, note: t("admin.home.textsChangedDefault"), to: "/admin/content" },
    { icon: Megaphone, label: t("common.announcements"), value: String(site.announcements.length), note: t("admin.home.showingRightNow"), to: "/admin/announcements" },
    { icon: SlidersHorizontal, label: t("admin.common.operatingRules"), value: `${changedRules}/${site.rules.length}`, note: t("admin.home.rulesChangedDefault"), to: "/admin/rules" },
    { icon: Boxes, label: t("common.products"), value: String(site.products.length), note: t("admin.home.inTheCatalog"), to: "/admin/products" },
  ];

  // The platform at a glance, from the demo data the role areas run on.
  const platform = [
    { label: t("admin.home.openProcurementDemands"), value: buyer.demands.filter((demand) => ["PUBLISHED", "CLOSED", "UNDER_EVALUATION"].includes(demand.status)).length },
    { label: t("common.transactionsInProgress"), value: Object.values(records).filter((record) => stageOf(record) !== "COMPLETED").length },
    { label: t("admin.home.openCoordinatorCases"), value: cases.filter((item) => item.status === "OPEN").length },
  ];

  return (
    <main className="ph-main lg-page ad-page">
      <header className="lg-head">
        <h1>{t("admin.home.administration")}</h1>
        <p>{t("admin.home.changeFarmoraSaysHowBehavesWithout")}</p>
      </header>

      <div className={`ad-status ad-status--${health}`} role="status">
        <span className="ad-status-dot" aria-hidden="true" />
        {health === "checking"
          ? t("admin.home.checkingTheFarmoraApi")
          : health === "up"
            ? site.source === "api"
              ? t("admin.home.apiConnectedChangesSavedEveryone")
              : t("admin.home.apiUpButSiteLoadedBefore")
            : t("admin.home.farmoraApiNotReachableSiteShows")}
      </div>

      <ul className="ad-tiles">
        {tiles.map(({ icon: Icon, label, value, note, to }) => (
          <li key={label}>
            <Link to={to} className="ph-card ad-tile">
              <span className="ad-tile-top">
                <small>{label}</small>
                <span className="lg-kpi-icon" aria-hidden="true">
                  <Icon size={17} strokeWidth={1.75} />
                </span>
              </span>
              <strong>{value}</strong>
              <span className="ad-tile-note">
                {note} <ArrowRight size={13} aria-hidden="true" />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="ad-columns">
        <section className="ph-card ad-panel" aria-labelledby="platform-title">
          <h2 id="platform-title">{t("admin.home.platformToday")}</h2>
          <dl className="ad-figures">
            {platform.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>
          <p className="ad-muted">{t("admin.home.demoDataRoleAreasRunUntil")}</p>
        </section>

        <section className="ph-card ad-panel" aria-labelledby="users-title">
          <h2 id="users-title">{t("admin.home.usersAndRoles")}</h2>
          <p className="ad-muted">
            {t("admin.home.accountsPasswordsRolesSupplierBuyerCoordinator")}
          </p>
          <a href={KEYCLOAK_CONSOLE} target="_blank" rel="noreferrer" className="ph-btn">
            {t("admin.home.openTheKeycloakConsole")} <ExternalLink size={14} />
          </a>
        </section>
      </div>
    </main>
  );
}
