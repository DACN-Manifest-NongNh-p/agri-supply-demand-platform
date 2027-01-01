// B0.3–B0.4: the supplier's production areas. An area goes to review with a profile of SUP-02, or from its own page once
// the identity is verified.
import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronRight, MapPin, Plus } from "lucide-react";
import { PageHead } from "../Buyer/ui/parts";
import { LoadFailed, Loading, StatusPill } from "@/components/verification/VerificationKit";
import { ownProfiles, refreshSummary, supplierApi, useResource } from "@/lib/verification/api";
import type { Area } from "@/lib/verification/types";
import { syncVerification } from "./model/store";
import { AreaEditor } from "./verification/AreaEditor";
import { t } from "@/i18n";

export default function AreasPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const profile = useResource(() => supplierApi.profile());
  const areas = useResource(() => supplierApi.areas());
  const sent = useResource(() => ownProfiles());

  useEffect(() => {
    if (areas.data) syncVerification(null, areas.data);
  }, [areas.data]);

  const onArea = (next: Area) => {
    areas.replace((current) => [next, ...(current ?? []).filter((item) => item.id !== next.id)].sort((a, b) => a.areaCode.localeCompare(b.areaCode)));
    void refreshSummary();
    void sent.reload();
    if (id === "new") navigate(`/supplier/areas/${next.id}`, { replace: true });
  };

  const problem = profile.error ?? areas.error;
  if (problem && !(profile.data && areas.data)) {
    return (
      <main className="ph-main bf-page">
        <LoadFailed problem={problem} onRetry={() => void Promise.all([profile.reload(), areas.reload()])} />
      </main>
    );
  }
  if (!profile.data || !areas.data) {
    return (
      <main className="ph-main bf-page">
        <Loading />
      </main>
    );
  }

  const identity = profile.data.review.status;
  const started = !!profile.data.supplierType;
  const list = areas.data;

  if (id && started) {
    const area = list.find((item) => item.id === id);
    if (id === "new" || area) return <AreaEditor key={id === "new" ? "new" : area!.id} area={area} identity={identity} waiting={sent.data?.find((item) => item.status === "PENDING_VERIFICATION")} onChange={onArea} />;
  }

  const needs = list.filter((area) => area.review.status === "NEEDS_ADDITIONAL_INFORMATION").length;
  return (
    <main className="ph-main bf-page vf-page">
      <PageHead
        icon={MapPin}
        title={t("common.productionAreas")}
        actions={
          started ? (
            <Link to="/supplier/areas/new" className="ph-btn ph-btn--primary">
              <Plus size={15} /> {t("supplier.areas.declareAnArea")}
            </Link>
          ) : undefined
        }
      />

      {!started ? (
        <p className="bf-callout bf-callout--warn">
          {t("supplier.areas.fillIdentityBeforeDeclaringProductionArea")}
          <Link to="/supplier/verification" className="ph-link-btn">
            {t("supplier.common.yourIdentity")}
          </Link>
        </p>
      ) : (
        identity !== "VERIFIED" && (
          <p className="bf-callout">
            {t("supplier.areas.draftAreasNowSentOnceIdentity")}
            <Link to="/supplier/verification" className="ph-link-btn">
              {t("supplier.common.yourIdentity")}
            </Link>
          </p>
        )
      )}

      <section className="ph-card vf-section">
        <header className="vf-section-head">
          <h2>
            <MapPin size={17} aria-hidden="true" /> {t("supplier.areas.yourAreas")}
            {needs > 0 && <span className="ph-count-badge is-alert">{needs}</span>}
          </h2>
        </header>
        {list.length === 0 ? (
          <p className="ph-empty">{t("supplier.areas.noProductionAreasYet")}</p>
        ) : (
          <ul className="vf-area-list">
            {list.map((area) => {
              const crops = area.crops.map((crop) => crop.productName).filter((name, index, all) => all.indexOf(name) === index);
              return (
                <li key={area.id}>
                  <Link to={`/supplier/areas/${area.id}`} className="vf-area">
                    <h3>
                      {area.areaName} <small className="ph-muted">· {area.areaCode}</small>
                    </h3>
                    <span className="vf-area-side">
                      <StatusPill status={area.review.status} />
                      <ChevronRight size={16} aria-hidden="true" />
                    </span>
                    <p>
                      {t("supplier.areas.placeTotalAreaHaHa", { place: [area.ward, area.province].filter(Boolean).join(", "), totalAreaHa: Number(area.totalAreaHa) })}{crops.length > 0 && ` · ${crops.join(", ")}`}
                    </p>
                    {area.review.status === "NEEDS_ADDITIONAL_INFORMATION" && area.review.note && <p className="bf-error">{area.review.note}</p>}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
