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

const FIELD_LABEL: Record<string, string> = {
  productionAreaId: "Production area",
  varietyId: "Variety",
  productionYear: "Year",
  season: "Season",
  productionStart: "Production start",
  productionEnd: "Production end",
  sowingDate: "Sowing date",
  growthDays: "Growth days",
  harvestStart: "Harvest from",
  harvestEnd: "Harvest to",
  cultivationAreaHa: "Hectares",
  cultivationMethod: "Farming method",
  productionType: "Grown in",
  expectedQuantity: "Expected yield",
  quantityUnit: "Unit",
  technicalInfo: "Technical information",
  notes: "Conditions",
  yieldFactors: "Yield factors",
  status: "Status",
};

export default function PlanDetailPage() {
  const { id = "" } = useParams();
  const plan = useResource(() => planApi.get(id), [id]);
  const changes = useResource(() => planApi.changes(id), [id]);
  const action = useAction();

  if (plan.loading && !plan.data) return <main className="ph-main"><Loading label="Loading the plan…" /></main>;
  if (plan.error || !plan.data) return <main className="ph-main"><LoadFailed problem={plan.error ?? { message: "Not found", fields: {} }} onRetry={() => void plan.reload()} /></main>;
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
        <ArrowLeft size={16} /> Production plans
      </Link>
      <PageHead
        eyebrow={`Production plan ${p.planCode}`}
        title={`${cropName(p.productName, p.productNameVi)} · ${p.varietyName}`}
        summary={`${p.area.areaCode} · ${p.area.areaName} · ${SEASON_LABEL[p.season]} ${p.productionYear}`}
        actions={
          <div className="sm-actions">
            <PlanStatusPill status={p.status} />
            {p.status === "ACTIVE" && (
              <Link to={`/supplier/plans/${p.id}/edit`} className="ph-btn">
                <Pencil size={14} /> Change
              </Link>
            )}
            {p.usable && (
              <Link to={`/supplier/lots/new?plan=${p.id}`} className="ph-btn ph-btn--primary">
                <PackagePlus size={15} /> Create lot
              </Link>
            )}
          </div>
        }
      />

      {p.status === "ACTIVE" && !p.usable && <p className="sm-callout is-warn">{p.unusableReason}: no new lots until it is resolved. Existing lots are not affected.</p>}

      <div className="sm-stats">
        <Stat label="Expected yield" value={qty(p.expectedQuantity, p.quantityUnit)} />
        <Stat label="In lots" value={qty(p.declaredQuantity, p.quantityUnit)} />
        <Stat label="Cultivated" value={ha(p.cultivationAreaHa)} hint={`of ${ha(p.area.totalAreaHa)} on the area`} />
        <Stat label="Harvest" value={dayRange(p.harvestStart, p.harvestEnd)} />
      </div>

      <div className="bf-columns">
        <div className="bf-col-main">
          <section className="ph-card bf-section">
            <div className="sm-section-title">
              <h2>Lots from this plan</h2>
              {p.usable && (
                <Link to={`/supplier/lots/new?plan=${p.id}`} className="ph-btn">
                  <PackagePlus size={14} /> New lot
                </Link>
              )}
            </div>
            <PlanMeter expected={p.expectedQuantity} declared={p.declaredQuantity} unit={p.quantityUnit} />
            {p.lots.length === 0 ? (
              <Empty>No lots yet. Create one when the harvest is near or done.</Empty>
            ) : (
              <div className="ph-table-scroll">
                <table className="at-table">
                  <thead>
                    <tr>
                      <th>Lot</th>
                      <th>Harvest</th>
                      <th className="at-num">Quantity</th>
                      <th>Status</th>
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
                        <td className="at-plain">{lot.harvestDate ? day(lot.harvestDate) : `Expected ${day(lot.expectedHarvestDate)}`}</td>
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
            <h2>Change history</h2>
            {(changes.data ?? []).length === 0 ? (
              <Empty>No changes since the plan was created on {when(p.createdAt)}.</Empty>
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
            <h2>Plan</h2>
            <Facts
              items={[
                ["Production period", dayRange(p.productionStart, p.productionEnd)],
                ["Sowing", day(p.sowingDate)],
                ["Growth period", p.growthDays ? `${p.growthDays} days` : null],
                ["Farming method", METHOD_LABEL[p.cultivationMethod]],
                ["Grown in", PRODUCTION_TYPE_LABEL[p.productionType]],
                ["Technical information", p.technicalInfo],
                ["Conditions", p.notes],
                ["Yield factors", p.yieldFactors],
              ]}
            />
          </section>
          <section className="ph-card bf-section">
            <h2>Production area</h2>
            <Facts
              items={[
                ["Area", `${p.area.areaCode} · ${p.area.areaName}`],
                ["Address", [p.area.detailAddress, p.area.ward, p.area.province].filter(Boolean).join(", ")],
                ["Total area", ha(p.area.totalAreaHa)],
                ["Verification", p.area.status === "VERIFIED" ? "Verified" : "Being verified again"],
              ]}
            />
            {p.lockedFields.length > 0 && (
              <p className="bf-hint">
                <Lock size={12} /> Area, variety and unit are fixed: the plan has lots.
              </p>
            )}
          </section>
          {p.status === "ACTIVE" && (
            <section className="ph-card bf-section">
              <h2>End the plan</h2>
              <p className="bf-hint">Close it when the season is over: no new lots, existing lots carry on. Cancel it only if nothing was published from it.</p>
              <div className="sm-actions">
                <ConfirmButton label="Close plan" confirmLabel="Close it" onConfirm={() => void act("close", () => planApi.close(p.id))} />
                <ConfirmButton label="Cancel plan" confirmLabel="Cancel it" danger disabled={published} onConfirm={() => void act("cancel", () => planApi.cancel(p.id))}>
                  <Ban size={14} />
                </ConfirmButton>
              </div>
              {published && <small className="bf-hint">The plan has published lots, so it can be closed but not cancelled.</small>}
            </section>
          )}
          <ServerProblem problem={action.problem} />
        </aside>
      </div>
    </main>
  );
}
