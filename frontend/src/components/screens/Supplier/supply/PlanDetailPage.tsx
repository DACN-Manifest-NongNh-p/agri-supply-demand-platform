// One production plan (SRD02-F02): what it says, how much of it is already in lots, its lots, its change history,
// and what can be done with it now.
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Ban, Lock, PackagePlus, Pencil } from "lucide-react";
import { Facts, PageHead } from "../../Buyer/ui/parts";
import { LoadFailed, Loading, ServerProblem } from "@/components/verification/VerificationKit";
import { planApi } from "@/lib/supply/api";
import { cropName, day, dayRange, ha, METHOD_LABEL, PRODUCTION_TYPE_LABEL, qty, SEASON_LABEL, when } from "@/lib/supply/labels";
import type { Plan } from "@/lib/supply/types";
import { useAction, useResource } from "@/lib/verification/api";
import { ConfirmButton, Empty, LotStatusPill, PlanMeter, PlanStatusPill, Stat } from "./parts";
import { dataLabel, serverText, t } from "@/i18n";

const FIELD_LABEL: Record<string, string> = {
  productionAreaId: t("common.productionArea"),
  varietyId: t("common.variety"),
  productionYear: t("supplier.common.year"),
  season: t("common.season"),
  productionStart: t("supplier.planDetail.productionStart"),
  productionEnd: t("supplier.planDetail.productionEnd"),
  sowingDate: t("supplier.planDetail.sowingDate"),
  growthDays: t("supplier.planDetail.growthDays"),
  harvestStart: t("supplier.common.harvestFrom"),
  harvestEnd: t("supplier.common.harvestTo"),
  cultivationAreaHa: t("supplier.planDetail.hectares"),
  cultivationMethod: t("common.farmingMethod"),
  productionType: t("supplier.common.grownIn"),
  expectedQuantity: t("supplier.common.expectedYield"),
  quantityUnit: t("supplier.common.unit"),
  technicalInfo: t("supplier.common.technicalInformation"),
  notes: t("common.conditions"),
  yieldFactors: t("supplier.planDetail.yieldFactors"),
  status: t("common.status"),
};

export default function PlanDetailPage() {
  const { id = "" } = useParams();
  const plan = useResource(() => planApi.get(id), [id]);
  const changes = useResource(() => planApi.changes(id), [id]);
  const action = useAction();

  if (plan.loading && !plan.data) return <main className="ph-main"><Loading label={t("supplier.common.loadingThePlan")} /></main>;
  if (plan.error || !plan.data) return <main className="ph-main"><LoadFailed problem={plan.error ?? { message: t("supplier.common.notFound"), fields: {} }} onRetry={() => void plan.reload()} /></main>;
  const p = plan.data;
  const act = async (name: string, run: () => Promise<Plan>) => {
    const next = await action.run(name, run);
    if (next) {
      plan.replace(next);
      void changes.reload();
    }
  };
  const published = p.lots.some((lot) => lot.status !== "DRAFT" && lot.status !== "CANCELLED");

  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/plans" className="ph-back">
        <ArrowLeft size={16} /> {t("supplier.common.productionPlans")}
      </Link>
      <PageHead
        eyebrow={t("supplier.planDetail.productionPlan", { planCode: p.planCode })}
        title={`${cropName(p.productName, p.productNameVi)} · ${dataLabel(p.varietyName)}`}
        summary={`${p.area.areaCode} · ${p.area.areaName} · ${SEASON_LABEL[p.season]} ${p.productionYear}`}
        actions={
          <div className="sm-actions">
            <PlanStatusPill status={p.status} />
            {p.status === "ACTIVE" && (
              <Link to={`/supplier/plans/${p.id}/edit`} className="ph-btn">
                <Pencil size={14} /> {t("common.change")}
              </Link>
            )}
            {p.usable && (
              <Link to={`/supplier/lots/new?plan=${p.id}`} className="ph-btn ph-btn--primary">
                <PackagePlus size={15} /> {t("supplier.common.createLot")}
              </Link>
            )}
          </div>
        }
      />

      {p.status === "ACTIVE" && !p.usable && <p className="sm-callout is-warn">{serverText(p.unusableReason)}{t("supplier.planDetail.noNewLotsUntilResolvedExisting")}</p>}

      <div className="sm-stats">
        <Stat label={t("supplier.common.expectedYield")} value={qty(p.expectedQuantity, p.quantityUnit)} />
        <Stat label={t("supplier.common.inLots")} value={qty(p.declaredQuantity, p.quantityUnit)} />
        <Stat label={t("supplier.planDetail.cultivated")} value={ha(p.cultivationAreaHa)} hint={t("supplier.planDetail.ofOnTheArea", { totalAreaHa: ha(p.area.totalAreaHa) })} />
        <Stat label={t("common.harvest")} value={dayRange(p.harvestStart, p.harvestEnd)} />
      </div>

      <div className="bf-columns">
        <div className="bf-col-main">
          <section className="ph-card bf-section">
            <div className="sm-section-title">
              <h2>{t("supplier.planDetail.lotsFromThisPlan")}</h2>
              {p.usable && (
                <Link to={`/supplier/lots/new?plan=${p.id}`} className="ph-btn">
                  <PackagePlus size={14} /> {t("supplier.common.newLot")}
                </Link>
              )}
            </div>
            <PlanMeter expected={p.expectedQuantity} declared={p.declaredQuantity} unit={p.quantityUnit} />
            {p.lots.length === 0 ? (
              <Empty>{t("supplier.planDetail.noLotsYetCreateOneWhen")}</Empty>
            ) : (
              <div className="ph-table-scroll">
                <table className="at-table">
                  <thead>
                    <tr>
                      <th>{t("common.lot")}</th>
                      <th>{t("common.harvest")}</th>
                      <th className="at-num">{t("common.quantity")}</th>
                      <th>{t("common.status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.lots.map((lot) => (
                      <tr key={lot.id}>
                        <td>
                          <Link to={`/supplier/lots/${lot.id}`} className="at-product">
                            <strong>{lot.lotCode}</strong>
                            {lot.lotName && <span>{lot.lotName}</span>}
                          </Link>
                        </td>
                        <td className="at-plain">{lot.harvestDate ? day(lot.harvestDate) : t("common.expectedExpectedHarvestDate", { expectedHarvestDate: day(lot.expectedHarvestDate) })}</td>
                        <td className="at-num">{qty(lot.totalQuantity, lot.quantityUnit)}</td>
                        <td>
                          <LotStatusPill status={lot.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="ph-card bf-section">
            <h2>{t("supplier.planDetail.changeHistory")}</h2>
            {(changes.data ?? []).length === 0 ? (
              <Empty>{t("supplier.planDetail.noChangesSincePlanCreated", { createdAt: when(p.createdAt) })}</Empty>
            ) : (
              <ol className="sm-timeline">
                {(changes.data ?? []).map((change) => (
                  <li key={change.id}>
                    <strong>
                      {Object.keys(change.changes)
                        .map((key) => FIELD_LABEL[key] ?? key)
                        .join(", ")}
                    </strong>
                    <small>
                      {when(change.changedAt)}
                      {change.changedByName ? ` · ${change.changedByName}` : ""}
                    </small>
                    <div>
                      {Object.entries(change.changes).map(([key, value]) => (
                        <small key={key} style={{ display: "block" }}>
                          {FIELD_LABEL[key] ?? key}: {value.from ?? "—"} → {value.to ?? "—"}
                        </small>
                      ))}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="bf-col-side">
          <section className="ph-card bf-section">
            <h2>{t("supplier.common.plan")}</h2>
            <Facts
              items={[
                [t("supplier.planDetail.productionPeriod"), dayRange(p.productionStart, p.productionEnd)],
                [t("supplier.planDetail.sowing"), day(p.sowingDate)],
                [t("supplier.planDetail.growthPeriod"), p.growthDays ? t("supplier.planDetail.growthDaysDays", { growthDays: p.growthDays }) : null],
                [t("common.farmingMethod"), METHOD_LABEL[p.cultivationMethod]],
                [t("supplier.common.grownIn"), PRODUCTION_TYPE_LABEL[p.productionType]],
                [t("supplier.common.technicalInformation"), p.technicalInfo],
                [t("common.conditions"), p.notes],
                [t("supplier.planDetail.yieldFactors"), p.yieldFactors],
              ]}
            />
          </section>
          <section className="ph-card bf-section">
            <h2>{t("common.productionArea")}</h2>
            <Facts
              items={[
                [t("common.area"), `${p.area.areaCode} · ${p.area.areaName}`],
                [t("common.address"), [p.area.detailAddress, p.area.ward, p.area.province].filter(Boolean).join(", ")],
                [t("common.totalArea"), ha(p.area.totalAreaHa)],
                [t("common.verification"), p.area.status === "VERIFIED" ? t("common.verified") : t("supplier.planDetail.beingVerifiedAgain")],
              ]}
            />
            {p.lockedFields.length > 0 && (
              <p className="bf-hint">
                <Lock size={12} /> {t("supplier.planDetail.areaVarietyUnitFixedPlanLots")}
              </p>
            )}
          </section>
          {p.status === "ACTIVE" && (
            <section className="ph-card bf-section">
              <h2>{t("supplier.planDetail.endThePlan")}</h2>
              <p className="bf-hint">{t("supplier.planDetail.closeWhenSeasonOverNoNew")}</p>
              <div className="sm-actions">
                <ConfirmButton label={t("supplier.planDetail.closePlan")} confirmLabel={t("supplier.planDetail.closeIt")} onConfirm={() => void act("close", () => planApi.close(p.id))} />
                <ConfirmButton label={t("supplier.planDetail.cancelPlan")} confirmLabel={t("supplier.common.cancelIt")} danger disabled={published} onConfirm={() => void act("cancel", () => planApi.cancel(p.id))}>
                  <Ban size={14} />
                </ConfirmButton>
              </div>
              {published && <small className="bf-hint">{t("supplier.planDetail.planPublishedLotsClosedButNot")}</small>}
            </section>
          )}
          <ServerProblem problem={action.problem} />
        </aside>
      </div>
    </main>
  );
}
