// One supply lot as the supplier sees it (SRD02-F06 → F08), one section per kind of information.
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarPlus, Copy, ExternalLink, Pencil, Send } from "lucide-react";
import { Facts, Field, PageHead, Pill, Tabs } from "../../Buyer/ui/parts";
import { LoadFailed, Loading, ServerProblem } from "@/components/verification/VerificationKit";
import { lotApi } from "@/lib/supply/api";
import { cropName, day, DELIVERY_LABEL, EVIDENCE_LABEL, LOT_STATUS_LABEL, METHOD_LABEL, PACKAGING_LABEL, price, qty, QUANTITY_EVENT_LABEL, SEASON_LABEL, when } from "@/lib/supply/labels";
import type { Lot } from "@/lib/supply/types";
import { useAction, useResource } from "@/lib/verification/api";
import { LotDetailPage as DemoLotDetailPage } from "../LotsPages";
import { ConfirmButton, Empty, LotStatusPill } from "./parts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lots of the trading demo (sell orders, auctions) still open on the demo page. */
export default function LotDetailRoute() {
  const { code = "" } = useParams();
  return UUID.test(code) ? <LotDetail id={code} /> : <DemoLotDetailPage />;
}

type HistoryTab = "versions" | "quantities";

const yesNo = (value: boolean) => (value ? "Yes" : "No");

function LotDetail({ id }: { id: string }) {
  const navigate = useNavigate();
  const lot = useResource(() => lotApi.get(id), [id]);
  const [history, setHistory] = useState<HistoryTab>("versions");
  const action = useAction();
  const [extendTo, setExtendTo] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  if (lot.loading && !lot.data) return <main className="ph-main"><Loading label="Loading the lot…" /></main>;
  if (lot.error || !lot.data) return <main className="ph-main"><LoadFailed problem={lot.error ?? { message: "Not found", fields: {} }} onRetry={() => void lot.reload()} /></main>;
  const l = lot.data;
  const t = l.terms;
  const draft = l.status === "DRAFT";
  const live = ["PUBLISHED", "PARTIALLY_RESERVED", "FULLY_RESERVED", "IN_TRANSACTION"].includes(l.status);
  const committed = l.reservedQuantity + l.inTransactionQuantity > 0;
  const expired = !!l.availableUntil && l.availableUntil < new Date().toISOString().slice(0, 10);
  const run = async (name: string, call: () => Promise<Lot>) => {
    const next = await action.run(name, call);
    if (next) lot.replace(next);
    return next;
  };

  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/lots" className="ph-back">
        <ArrowLeft size={16} /> Supply lots
      </Link>
      <PageHead
        eyebrow={`Supply lot ${l.lotCode}`}
        title={`${cropName(l.productName, l.productNameVi)} · ${l.varietyName}`}
        actions={
          <div className="sm-actions">
            <LotStatusPill status={l.status} />
            {draft && (
              <>
                <Link to={`/supplier/lots/${l.id}/edit`} className="ph-btn">
                  <Pencil size={14} /> Continue
                </Link>
                <Link to={`/supplier/lots/${l.id}/edit?step=review`} className="ph-btn ph-btn--primary">
                  <Send size={14} /> Check & publish
                </Link>
              </>
            )}
            {live && (
              <Link to={`/supplier/lots/${l.id}/edit`} className="ph-btn ph-btn--primary">
                <Pencil size={14} /> Change
              </Link>
            )}
            <button
              type="button"
              className="ph-btn"
              disabled={action.busy !== null}
              onClick={async () => {
                const copy = await action.run("copy", () => lotApi.copy(l.id));
                if (copy) navigate(`/supplier/lots/${copy.id}/edit`);
              }}
            >
              <Copy size={14} /> Copy
            </button>
          </div>
        }
      />
      <ServerProblem problem={action.problem} />

      <div className="bf-columns">
        <div className="bf-col-main">
          <section className="ph-card bf-section">
            <h2>Quantity</h2>
            <Facts
              items={[
                ["Total", qty(l.totalQuantity, l.quantityUnit)],
                ["Available", qty(l.availableQuantity, l.quantityUnit)],
                ["Held", qty(l.reservedQuantity, l.quantityUnit)],
                ["In transactions", qty(l.inTransactionQuantity, l.quantityUnit)],
                ["Minimum order", l.minimumOrderQuantity ? qty(l.minimumOrderQuantity, l.quantityUnit) : null],
              ]}
            />
          </section>

          <section className="ph-card bf-section">
            <h2>Lot</h2>
            <Facts
              items={[
                ["Lot name", l.lotName],
                ["Description", l.description],
                ["Expected harvest", l.expectedHarvestDate ? day(l.expectedHarvestDate) : null],
                ["Harvested on", l.harvestDate ? day(l.harvestDate) : null],
                ["Ready from", l.availableFrom ? day(l.availableFrom) : null],
                ["Supply deadline", l.availableUntil ? day(l.availableUntil) : null],
                ["Extra supply", l.additionalSupply],
                ["Other information", l.additionalInfo],
              ]}
            />
          </section>

          <section className="ph-card bf-section">
            <h2>Quality</h2>
            <Facts
              items={[
                ...l.quality.filter((item) => item.value).map((item): [string, string] => [item.attribute, `${item.value}${item.unit ? ` ${item.unit}` : ""}`]),
                ["Packaging", l.packagingType ? PACKAGING_LABEL[l.packagingType] : null],
                ["Pack size", l.packagingSpec],
                ["Storage", l.storageCondition],
                ["Storage temperature", l.storageTemperature],
                ...l.standards.map((standard): [string, string] => ["Standard", standard.name]),
              ]}
            />
          </section>

          <section className="ph-card bf-section">
            <h2>Evidence</h2>
            {l.evidence.length === 0 ? (
              <Empty>No files.</Empty>
            ) : (
              <div className="sm-files">
                {l.evidence.map((item) => (
                  <div key={item.id} className="sm-file">
                    <Pill tone={item.evidenceType === "PRODUCT_IMAGE" ? "good" : "neutral"}>{EVIDENCE_LABEL[item.evidenceType]}</Pill>
                    <span title={item.fileName}>{item.fileName}</span>
                    <small className="bf-hint">{when(item.uploadedAt)}</small>
                    <button type="button" className="ph-btn ph-btn--icon" aria-label={`Open ${item.fileName}`} onClick={() => void lotApi.openEvidence(l.id, item.id)}>
                      <ExternalLink size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="ph-card bf-section">
            <h2>Supply terms</h2>
            <Facts
              items={[
                ["Asking price", price(t?.askingPrice, t?.priceUnit)],
                ["Price note", t?.priceNote ?? null],
                ["Offer valid until", t?.offerValidUntil ? day(t.offerValidUntil) : null],
                ["Delivery", t?.deliveryMethod ? DELIVERY_LABEL[t.deliveryMethod] : null],
                ["Handover address", t?.deliveryAddress ?? null],
                ["Ward", t?.deliveryWard ?? null],
                ["Province", t?.deliveryProvince ?? null],
                ["Delivery zone", t?.deliveryZoneName ?? null],
                ["Partial orders", t ? (t.partialSupplyAllowed ? "Allowed" : "Whole lot only") : null],
                ["Transport", t?.transportConditions ?? null],
                ["Storage in transport", t?.transitStorageConditions ?? null],
                ["Other conditions", t?.termsDescription ?? null],
              ]}
            />
          </section>

          <section className="ph-card bo-panel">
            <Tabs
              panel
              label="History"
              value={history}
              onChange={setHistory}
              tabs={[
                { id: "versions", label: "Versions", count: l.currentVersion },
                { id: "quantities", label: "Quantity history" },
              ]}
            />
            <div className="bf-section">{history === "versions" ? <VersionsTab id={l.id} /> : <QuantitiesTab id={l.id} unit={l.quantityUnit} />}</div>
          </section>
        </div>

        <aside className="bf-col-side">
          <section className="ph-card bf-section">
            <h2>Status</h2>
            <Facts
              items={[
                ["Status", LOT_STATUS_LABEL[l.status]],
                ["Visible to buyers", draft ? null : yesNo(l.offering)],
                ["Hidden because", !draft && !l.offering ? l.hiddenReason : null],
                ["Version", l.currentVersion ? String(l.currentVersion) : null],
                ["Published", l.publishedAt ? when(l.publishedAt) : null],
                ["Accuracy confirmed", l.accuracyConfirmedAt ? when(l.accuracyConfirmedAt) : "No"],
                ["Cancelled", l.cancelledAt ? when(l.cancelledAt) : null],
                ["Cancel reason", l.cancelReason],
                ["Above the plan because", l.overPlanReason],
              ]}
            />
          </section>

          <section className="ph-card bf-section">
            <h2>Origin</h2>
            <Facts
              items={[
                ["Plan", <Link key="plan" to={`/supplier/plans/${l.origin.planId}`}>{l.origin.planCode}</Link>],
                ["Season", SEASON_LABEL[l.origin.season]],
                ["Year", String(l.origin.productionYear)],
                ["Farming method", METHOD_LABEL[l.origin.cultivationMethod]],
                ["Area code", l.origin.areaCode],
                ["Area name", l.origin.areaName],
                ["Ward", l.origin.ward],
                ["Province", l.origin.province],
                ["PUC", l.origin.puc],
                ["PUC verified", l.origin.puc ? yesNo(l.origin.pucVerified) : null],
              ]}
            />
          </section>

          {live && !expired && (
            <section className="ph-card bf-section">
              <h2>Extend deadline</h2>
              <Field label="New supply deadline" error={action.problem?.fields["basics.availableUntil"]}>
                <input type="date" min={l.availableUntil ?? undefined} value={extendTo} onChange={(event) => setExtendTo(event.target.value)} />
              </Field>
              <button type="button" className="ph-btn" disabled={!extendTo || action.busy !== null} onClick={() => void run("extend", () => lotApi.extend(l.id, extendTo))}>
                <CalendarPlus size={14} /> Extend
              </button>
            </section>
          )}

          {(live || draft) && (
            <section className="ph-card bf-section">
              <h2>Cancel lot</h2>
              <Field label="Reason">
                <input value={cancelReason} disabled={committed} onChange={(event) => setCancelReason(event.target.value)} />
              </Field>
              <ConfirmButton label="Cancel lot" confirmLabel="Cancel it" danger disabled={committed} onConfirm={() => void run("cancel", () => lotApi.cancel(l.id, cancelReason))} />
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}

function VersionsTab({ id }: { id: string }) {
  const versions = useResource(() => lotApi.versions(id), [id]);
  if (versions.loading && !versions.data) return <Loading label="Loading versions…" />;
  const list = versions.data ?? [];
  if (list.length === 0) return <Empty>No versions.</Empty>;
  return (
    <ol className="sm-timeline">
      {list.map((version) => (
        <li key={version.versionNumber}>
          <strong>
            Version {version.versionNumber}
            {version.versionNumber === 1 ? " · published" : ""}
          </strong>
          <small>
            {when(version.createdAt)}
            {version.createdByName ? ` · ${version.createdByName}` : ""}
          </small>
          {version.changeReason && <div>{version.changeReason}</div>}
          <small>
            {qty(version.snapshot.totalQuantity, version.snapshot.quantityUnit)} · {LOT_STATUS_LABEL[version.snapshot.status]} · {price(version.snapshot.terms?.askingPrice, version.snapshot.terms?.priceUnit)} · until {day(version.snapshot.availableUntil)}
          </small>
        </li>
      ))}
    </ol>
  );
}

function QuantitiesTab({ id, unit }: { id: string; unit: string }) {
  const events = useResource(() => lotApi.quantityEvents(id), [id]);
  if (events.loading && !events.data) return <Loading label="Loading the history…" />;
  const list = events.data ?? [];
  if (list.length === 0) return <Empty>No movements.</Empty>;
  return (
    <div className="ph-table-scroll">
      <table className="at-table">
        <thead>
          <tr>
            <th>When</th>
            <th>What</th>
            <th className="at-num">Quantity</th>
            <th className="at-num">Available</th>
            <th className="at-num">Held</th>
            <th className="at-num">Sold</th>
            <th>From</th>
          </tr>
        </thead>
        <tbody>
          {list.map((event) => (
            <tr key={event.id}>
              <td className="at-plain">{when(event.createdAt)}</td>
              <td className="at-plain">{QUANTITY_EVENT_LABEL[event.operation] ?? event.operation}</td>
              <td className="at-num">{qty(event.quantity, unit)}</td>
              <td className="at-num">{qty(event.availableAfter, unit)}</td>
              <td className="at-num">{qty(event.reservedAfter, unit)}</td>
              <td className="at-num">{qty(event.inTransactionAfter, unit)}</td>
              <td className="at-plain">{event.sourceRef ? `${event.sourceType ?? ""} ${event.sourceRef}` : "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
