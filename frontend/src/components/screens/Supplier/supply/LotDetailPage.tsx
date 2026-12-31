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
import { dataLabel, serverText, t as tr } from "@/i18n";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lots of the trading demo (sell orders, auctions) still open on the demo page. */
export default function LotDetailRoute() {
  const { code = "" } = useParams();
  return UUID.test(code) ? <LotDetail id={code} /> : <DemoLotDetailPage />;
}

type HistoryTab = "versions" | "quantities";

const yesNo = (value: boolean) => (value ? tr("supplier.common.yes") : tr("supplier.common.no"));

function LotDetail({ id }: { id: string }) {
  const navigate = useNavigate();
  const lot = useResource(() => lotApi.get(id), [id]);
  const [history, setHistory] = useState<HistoryTab>("versions");
  const action = useAction();
  const [extendTo, setExtendTo] = useState("");
  const [cancelReason, setCancelReason] = useState("");

  if (lot.loading && !lot.data) return <main className="ph-main"><Loading label={tr("common.loadingTheLot")} /></main>;
  if (lot.error || !lot.data) return <main className="ph-main"><LoadFailed problem={lot.error ?? { message: tr("supplier.common.notFound"), fields: {} }} onRetry={() => void lot.reload()} /></main>;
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
        <ArrowLeft size={16} /> {tr("common.supplyLots")}
      </Link>
      <PageHead
        eyebrow={tr("supplier.lotDetail.supplyLot", { lotCode: l.lotCode })}
        title={`${cropName(l.productName, l.productNameVi)} · ${dataLabel(l.varietyName)}`}
        actions={
          <div className="sm-actions">
            <LotStatusPill status={l.status} />
            {draft && (
              <>
                <Link to={`/supplier/lots/${l.id}/edit`} className="ph-btn">
                  <Pencil size={14} /> {tr("supplier.lotDetail.continue")}
                </Link>
                <Link to={`/supplier/lots/${l.id}/edit?step=review`} className="ph-btn ph-btn--primary">
                  <Send size={14} /> {tr("supplier.common.checkPublish")}
                </Link>
              </>
            )}
            {live && (
              <Link to={`/supplier/lots/${l.id}/edit`} className="ph-btn ph-btn--primary">
                <Pencil size={14} /> {tr("common.change")}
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
              <Copy size={14} /> {tr("supplier.lotDetail.copy")}
            </button>
          </div>
        }
      />
      <ServerProblem problem={action.problem} />

      <div className="bf-columns">
        <div className="bf-col-main">
          <section className="ph-card bf-section">
            <h2>{tr("common.quantity")}</h2>
            <Facts
              items={[
                [tr("common.total"), qty(l.totalQuantity, l.quantityUnit)],
                [tr("common.available"), qty(l.availableQuantity, l.quantityUnit)],
                [tr("common.held"), qty(l.reservedQuantity, l.quantityUnit)],
                [tr("supplier.common.inTransactions"), qty(l.inTransactionQuantity, l.quantityUnit)],
                [tr("common.minimumOrder"), l.minimumOrderQuantity ? qty(l.minimumOrderQuantity, l.quantityUnit) : null],
              ]}
            />
          </section>

          <section className="ph-card bf-section">
            <h2>{tr("common.lot")}</h2>
            <Facts
              items={[
                [tr("supplier.common.lotName"), l.lotName],
                [tr("common.description"), l.description],
                [tr("supplier.common.expectedHarvest"), l.expectedHarvestDate ? day(l.expectedHarvestDate) : null],
                [tr("supplier.common.harvestedOn"), l.harvestDate ? day(l.harvestDate) : null],
                [tr("supplier.common.readyFrom"), l.availableFrom ? day(l.availableFrom) : null],
                [tr("supplier.common.supplyDeadline"), l.availableUntil ? day(l.availableUntil) : null],
                [tr("supplier.lotDetail.extraSupply"), l.additionalSupply],
                [tr("supplier.common.otherInformation"), l.additionalInfo],
              ]}
            />
          </section>

          <section className="ph-card bf-section">
            <h2>{tr("common.quality")}</h2>
            <Facts
              items={[
                ...l.quality.filter((item) => item.value).map((item): [string, string] => [item.attribute, `${item.value}${item.unit ? ` ${item.unit}` : ""}`]),
                [tr("common.packaging"), l.packagingType ? PACKAGING_LABEL[l.packagingType] : null],
                [tr("supplier.common.packSize"), l.packagingSpec],
                [tr("common.storage"), l.storageCondition],
                [tr("supplier.common.storageTemperature"), l.storageTemperature],
                ...l.standards.map((standard): [string, string] => [tr("common.standard"), standard.name]),
              ]}
            />
          </section>

          <section className="ph-card bf-section">
            <h2>{tr("common.evidence")}</h2>
            {l.evidence.length === 0 ? (
              <Empty>{tr("supplier.lotDetail.noFiles")}</Empty>
            ) : (
              <div className="sm-files">
                {l.evidence.map((item) => (
                  <div key={item.id} className="sm-file">
                    <Pill tone={item.evidenceType === "PRODUCT_IMAGE" ? "good" : "neutral"}>{EVIDENCE_LABEL[item.evidenceType]}</Pill>
                    <span title={item.fileName}>{item.fileName}</span>
                    <small className="bf-hint">{when(item.uploadedAt)}</small>
                    <button type="button" className="ph-btn ph-btn--icon" aria-label={tr("common.openFileName", { fileName: item.fileName })} onClick={() => void lotApi.openEvidence(l.id, item.id)}>
                      <ExternalLink size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="ph-card bf-section">
            <h2>{tr("common.supplyTerms")}</h2>
            <Facts
              items={[
                [tr("common.askingPrice"), price(t?.askingPrice, t?.priceUnit)],
                [tr("common.priceNote"), t?.priceNote ?? null],
                [tr("common.offerValidUntil"), t?.offerValidUntil ? day(t.offerValidUntil) : null],
                [tr("common.delivery"), t?.deliveryMethod ? DELIVERY_LABEL[t.deliveryMethod] : null],
                [tr("supplier.lotDetail.handoverAddress"), t?.deliveryAddress ?? null],
                [tr("supplier.lotDetail.ward"), t?.deliveryWard ?? null],
                [tr("common.province"), t?.deliveryProvince ?? null],
                [tr("common.deliveryZone"), t?.deliveryZoneName ?? null],
                [tr("common.partialOrders"), t ? (t.partialSupplyAllowed ? tr("common.allowed") : tr("common.wholeLotOnly")) : null],
                [tr("common.transport"), t?.transportConditions ?? null],
                [tr("common.storageInTransport"), t?.transitStorageConditions ?? null],
                [tr("common.otherConditions"), t?.termsDescription ?? null],
              ]}
            />
          </section>

          <section className="ph-card bo-panel">
            <Tabs
              panel
              label={tr("common.history")}
              value={history}
              onChange={setHistory}
              tabs={[
                { id: "versions", label: tr("supplier.common.versions"), count: l.currentVersion },
                { id: "quantities", label: tr("supplier.lotDetail.quantityHistory") },
              ]}
            />
            <div className="bf-section">{history === "versions" ? <VersionsTab id={l.id} /> : <QuantitiesTab id={l.id} unit={l.quantityUnit} />}</div>
          </section>
        </div>

        <aside className="bf-col-side">
          <section className="ph-card bf-section">
            <h2>{tr("common.status")}</h2>
            <Facts
              items={[
                [tr("common.status"), LOT_STATUS_LABEL[l.status]],
                [tr("supplier.lotDetail.visibleToBuyers"), draft ? null : yesNo(l.offering)],
                [tr("supplier.lotDetail.hiddenBecause"), !draft && !l.offering ? serverText(l.hiddenReason) : null],
                [tr("common.version"), l.currentVersion ? String(l.currentVersion) : null],
                [tr("common.published"), l.publishedAt ? when(l.publishedAt) : null],
                [tr("supplier.lotDetail.accuracyConfirmed"), l.accuracyConfirmedAt ? when(l.accuracyConfirmedAt) : tr("supplier.common.no")],
                [tr("common.cancelled"), l.cancelledAt ? when(l.cancelledAt) : null],
                [tr("supplier.lotDetail.cancelReason"), l.cancelReason],
                [tr("supplier.lotDetail.aboveThePlanBecause"), l.overPlanReason],
              ]}
            />
          </section>

          <section className="ph-card bf-section">
            <h2>{tr("common.origin")}</h2>
            <Facts
              items={[
                [tr("supplier.common.plan"), <Link key="plan" to={`/supplier/plans/${l.origin.planId}`}>{l.origin.planCode}</Link>],
                [tr("common.season"), SEASON_LABEL[l.origin.season]],
                [tr("supplier.common.year"), String(l.origin.productionYear)],
                [tr("common.farmingMethod"), METHOD_LABEL[l.origin.cultivationMethod]],
                [tr("supplier.lotDetail.areaCode"), l.origin.areaCode],
                [tr("supplier.common.areaName"), l.origin.areaName],
                [tr("supplier.lotDetail.ward"), l.origin.ward],
                [tr("common.province"), l.origin.province],
                ["PUC", l.origin.puc],
                [tr("supplier.lotDetail.pucVerified"), l.origin.puc ? yesNo(l.origin.pucVerified) : null],
              ]}
            />
          </section>

          {live && !expired && (
            <section className="ph-card bf-section">
              <h2>{tr("supplier.lotDetail.extendDeadline")}</h2>
              <Field label={tr("supplier.lotDetail.newSupplyDeadline")} error={action.problem?.fields["basics.availableUntil"]}>
                <input type="date" min={l.availableUntil ?? undefined} value={extendTo} onChange={(event) => setExtendTo(event.target.value)} />
              </Field>
              <button type="button" className="ph-btn" disabled={!extendTo || action.busy !== null} onClick={() => void run("extend", () => lotApi.extend(l.id, extendTo))}>
                <CalendarPlus size={14} /> {tr("supplier.lotDetail.extend")}
              </button>
            </section>
          )}

          {(live || draft) && (
            <section className="ph-card bf-section">
              <h2>{tr("supplier.common.cancelLot")}</h2>
              <Field label={tr("common.reason")}>
                <input value={cancelReason} disabled={committed} onChange={(event) => setCancelReason(event.target.value)} />
              </Field>
              <ConfirmButton label={tr("supplier.common.cancelLot")} confirmLabel={tr("supplier.common.cancelIt")} danger disabled={committed} onConfirm={() => void run("cancel", () => lotApi.cancel(l.id, cancelReason))} />
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}

function VersionsTab({ id }: { id: string }) {
  const versions = useResource(() => lotApi.versions(id), [id]);
  if (versions.loading && !versions.data) return <Loading label={tr("supplier.lotDetail.loadingVersions")} />;
  const list = versions.data ?? [];
  if (list.length === 0) return <Empty>{tr("supplier.lotDetail.noVersions")}</Empty>;
  return (
    <ol className="sm-timeline">
      {list.map((version) => (
        <li key={version.versionNumber}>
          <strong>
            {tr("supplier.lotDetail.versionVersionNumberNote", { versionNumber: version.versionNumber, note: version.versionNumber === 1 ? tr("supplier.lotDetail.published") : "" })}
          </strong>
          <small>
            {when(version.createdAt)}
            {version.createdByName ? ` · ${version.createdByName}` : ""}
          </small>
          {version.changeReason && <div>{version.changeReason}</div>}
          <small>
            {tr("supplier.lotDetail.totalQuantityLotStatusAskingPriceUntilAvailableUntil", { totalQuantity: qty(version.snapshot.totalQuantity, version.snapshot.quantityUnit), lotStatus: LOT_STATUS_LABEL[version.snapshot.status], askingPrice: price(version.snapshot.terms?.askingPrice, version.snapshot.terms?.priceUnit), availableUntil: day(version.snapshot.availableUntil) })}
          </small>
        </li>
      ))}
    </ol>
  );
}

function QuantitiesTab({ id, unit }: { id: string; unit: string }) {
  const events = useResource(() => lotApi.quantityEvents(id), [id]);
  if (events.loading && !events.data) return <Loading label={tr("supplier.lotDetail.loadingTheHistory")} />;
  const list = events.data ?? [];
  if (list.length === 0) return <Empty>{tr("supplier.lotDetail.noMovements")}</Empty>;
  return (
    <div className="ph-table-scroll">
      <table className="at-table">
        <thead>
          <tr>
            <th>{tr("common.when")}</th>
            <th>{tr("supplier.lotDetail.what")}</th>
            <th className="at-num">{tr("common.quantity")}</th>
            <th className="at-num">{tr("common.available")}</th>
            <th className="at-num">{tr("common.held")}</th>
            <th className="at-num">{tr("supplier.common.sold")}</th>
            <th>{tr("common.from")}</th>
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
