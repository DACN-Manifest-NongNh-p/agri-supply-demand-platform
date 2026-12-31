// B3.2 supplier-led auction: auction part of a published lot with sealed bids; when it ends, choose
// who gets how much. Each chosen buyer confirms within the window; a decline or expiry lets you pick a
// replacement bid. Confirmed allocations become transactions.
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Gavel, Plus } from "lucide-react";
import { Facts, Field, History, PageHead, Pill, ReasonDialog, TimeLeft } from "../Buyer/ui/parts";
import { kg, perKg, vnd } from "../Buyer/ui/format";
import { formatDateTime, fromLocalInput, toLocalInput } from "../Buyer/model/time";
import {
  allocate,
  cancelAuction,
  deleteDraftAuction,
  endEarly,
  finishAuction,
  lotAvailable,
  lotTradable,
  publishAuction,
  saveAuction,
  useSupplierData,
  type AuctionDraft,
} from "./model/store";
import { FormProblem, SellingGate } from "./ui";
import { MY_AUCTION_LABEL, MY_AUCTION_TONE } from "./labels";
import { codeLabel, dataLabel, t } from "@/i18n";

export function AuctionsPage() {
  const data = useSupplierData();
  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={Gavel}
        title={t("supplier.auctions.yourAuctions")}
        summary={t("supplier.auctions.takingBidsToAllocate", { active: data.auctions.filter((item) => item.status === "ACTIVE").length, ended: data.auctions.filter((item) => item.status === "ENDED").length })}
        help={t("supplier.auctions.putPartPublishedLotUpAuction")}
        actions={
          <Link to="/supplier/auctions/new" className="ph-btn ph-btn--primary">
            <Plus size={15} /> {t("supplier.auctions.newAuction")}
          </Link>
        }
      />
      <section className="ph-card bo-panel">
        {data.auctions.length === 0 ? (
          <p className="ph-empty">{t("supplier.auctions.noAuctionsYet")}</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>{t("common.auction")}</th>
                  <th className="at-num">{t("common.quantity")}</th>
                  <th className="at-num">{t("supplier.auctions.starting")}</th>
                  <th>{t("supplier.auctions.timing")}</th>
                  <th className="at-num">{t("supplier.auctions.bids")}</th>
                  <th>{t("common.status")}</th>
                </tr>
              </thead>
              <tbody>
                {data.auctions.map((auction) => (
                  <tr key={auction.code}>
                    <td>
                      <Link to={`/supplier/auctions/${auction.code}`} className="at-product">
                        <strong>{auction.name}</strong>
                        <span>
                          {t("supplier.auctions.codeCropVarietyGradeLotCode", { code: auction.code, crop: dataLabel(auction.crop), variety: dataLabel(auction.variety), grade: auction.grade, lotCode: auction.lotCode })}
                        </span>
                      </Link>
                    </td>
                    <td className="at-num">{kg(auction.quantity)}</td>
                    <td className="at-num">{perKg(auction.startingPrice)}</td>
                    <td className="at-plain">{auction.status === "ACTIVE" ? <TimeLeft until={auction.endTime} prefix={t("supplier.auctions.endsIn")} /> : auction.status === "SCHEDULED" ? t("supplier.auctions.opensStartTime", { startTime: formatDateTime(auction.startTime) }) : formatDateTime(auction.endedAt ?? auction.endTime)}</td>
                    <td className="at-num">{data.bids.filter((bid) => bid.auctionCode === auction.code).length}</td>
                    <td>
                      <Pill tone={MY_AUCTION_TONE[auction.status]}>{MY_AUCTION_LABEL[auction.status]}</Pill>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export function AuctionFormPage() {
  const data = useSupplierData();
  const navigate = useNavigate();
  const { code } = useParams();
  const [params] = useSearchParams();
  const existing = code ? data.auctions.find((item) => item.code === code && item.status === "DRAFT") : undefined;
  const lots = data.lots.filter(lotTradable);
  const [draft, setDraft] = useState<AuctionDraft>(() => {
    const start = Date.now() + 5 * 60_000;
    return existing
      ? { lotCode: existing.lotCode, name: existing.name, description: existing.description, quantity: existing.quantity, minBid: existing.minBid, startingPrice: existing.startingPrice, startTime: existing.startTime, endTime: existing.endTime, deliveryLocation: existing.deliveryLocation, deliveryTerms: existing.deliveryTerms, conditions: existing.conditions }
      : { lotCode: params.get("lot") ?? lots[0]?.code ?? "", name: "", quantity: 0, minBid: 100, startingPrice: 0, startTime: start, endTime: start + 2 * 3_600_000, deliveryLocation: lots.find((lot) => lot.code === params.get("lot"))?.deliveryLocation ?? lots[0]?.deliveryLocation ?? "" };
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof AuctionDraft>(key: K, value: AuctionDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const lot = data.lots.find((item) => item.code === draft.lotCode);
  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/auctions" className="ph-back">
        <ArrowLeft size={16} /> {t("common.auctions")}
      </Link>
      <PageHead eyebrow={existing ? t("supplier.common.draftCode", { code: existing.code }) : t("supplier.auctions.newAuction")} title={draft.name || t("common.auctionDetails")} summary={t("supplier.auctions.savedDraftQuantityHeldLotWhen")} />
      <form
        className="ph-card bf-section lc-form"
        onSubmit={(event) => {
          event.preventDefault();
          const result = saveAuction(draft, existing?.code);
          if (result.ok) navigate(`/supplier/auctions/${result.value}`);
          else setErrors(result.errors);
        }}
      >
        <SellingGate />
        <div className="bf-grid">
          <Field label={t("common.supplyLot")} error={errors.lotCode}>
            <select value={draft.lotCode} onChange={(e) => set("lotCode", e.target.value)}>
              <option value="">{t("common.choose")}</option>
              {lots.map((item) => <option key={item.code} value={item.code}>{t("supplier.common.codeCropVarietyItemFree", { code: item.code, crop: dataLabel(item.crop), variety: dataLabel(item.variety), item: kg(lotAvailable(item)) })}</option>)}
            </select>
          </Field>
          <Field label={t("supplier.auctions.auctionName")} error={errors.name}>
            <input value={draft.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label={t("common.quantityKg")} error={errors.quantity} hint={lot ? t("supplier.auctions.lotFree", { lot: kg(lotAvailable(lot)) }) : undefined}>
            <input type="number" min={0} value={draft.quantity || ""} onChange={(e) => set("quantity", Number(e.target.value))} />
          </Field>
          <Field label={t("supplier.auctions.minimumBidKg")} error={errors.minBid}>
            <input type="number" min={1} value={draft.minBid || ""} onChange={(e) => set("minBid", Number(e.target.value))} />
          </Field>
          <Field label={t("supplier.auctions.startingPricePerKg")} error={errors.startingPrice}>
            <input type="number" min={0} value={draft.startingPrice || ""} onChange={(e) => set("startingPrice", Number(e.target.value))} />
          </Field>
          <Field label={t("common.opens")}>
            <input type="datetime-local" value={toLocalInput(draft.startTime)} onChange={(e) => set("startTime", fromLocalInput(e.target.value))} />
          </Field>
          <Field label={t("common.closes")} error={errors.endTime}>
            <input type="datetime-local" value={toLocalInput(draft.endTime)} onChange={(e) => set("endTime", fromLocalInput(e.target.value))} />
          </Field>
          <Field label={t("supplier.common.handoverLocation")} error={errors.deliveryLocation}>
            <input value={draft.deliveryLocation} onChange={(e) => set("deliveryLocation", e.target.value)} />
          </Field>
          <Field label={t("supplier.auctions.deliveryTerms")} wide>
            <input value={draft.deliveryTerms ?? ""} onChange={(e) => set("deliveryTerms", e.target.value)} />
          </Field>
          <Field label={t("common.description")} wide>
            <textarea rows={2} value={draft.description ?? ""} onChange={(e) => set("description", e.target.value)} />
          </Field>
          <Field label={t("supplier.auctions.conditionsForBidders")} wide>
            <input value={draft.conditions ?? ""} onChange={(e) => set("conditions", e.target.value)} />
          </Field>
        </div>
        <FormProblem errors={errors} />
        <div className="bf-actions">
          <button type="submit" className="ph-btn ph-btn--primary">
            {t("common.saveDraft")}
          </button>
        </div>
      </form>
    </main>
  );
}

export function AuctionDetailPage() {
  const { code } = useParams();
  const data = useSupplierData();
  const navigate = useNavigate();
  const auction = data.auctions.find((item) => item.code === code);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [split, setSplit] = useState<Record<string, number>>({});
  const [asking, setAsking] = useState<"cancel" | "end" | null>(null);
  if (!auction) {
    return (
      <main className="ph-main">
        <Link to="/supplier/auctions" className="ph-back">
          <ArrowLeft size={16} /> {t("common.auctions")}
        </Link>
        <p className="ph-empty">{t("common.auction")} {code} {t("common.wasNotFound")}</p>
      </main>
    );
  }
  const bids = data.bids.filter((bid) => bid.auctionCode === auction.code).sort((a, b) => b.price - a.price || a.submittedAt - b.submittedAt);
  const allocations = data.allocations.filter((item) => item.auctionCode === auction.code);
  const live = allocations.filter((item) => ["PENDING_CONFIRMATION", "CONFIRMED"].includes(item.status)).reduce((sum, item) => sum + item.quantity, 0);
  const choosing = auction.status === "ENDED" || (auction.status === "PENDING_CONFIRMATION" && !allocations.some((item) => item.status === "PENDING_CONFIRMATION") && live < auction.quantity);
  const chosen = Object.values(split).reduce((sum, value) => sum + (value || 0), 0);
  const result = (r: { ok: boolean; errors?: Record<string, string> }) => setErrors(r.ok ? {} : r.errors ?? {});

  return (
    <main className="ph-main bf-page">
      <Link to="/supplier/auctions" className="ph-back">
        <ArrowLeft size={16} /> {t("common.auctions")}
      </Link>
      <PageHead eyebrow={t("common.auctionCode", { code: auction.code })} title={auction.name} summary={t("supplier.auctions.fromLot", { quantity: kg(auction.quantity), crop: dataLabel(auction.crop).toLowerCase(), startingPrice: perKg(auction.startingPrice), lotCode: auction.lotCode })} actions={<Pill tone={MY_AUCTION_TONE[auction.status]}>{MY_AUCTION_LABEL[auction.status]}</Pill>} />
      <div className="bf-columns">
        <div className="bf-col-main">
          {auction.status === "DRAFT" && (
            <section className="ph-card bf-section">
              <h2>{t("common.publish")}</h2>
              <SellingGate />
              <div className="bf-actions">
                <button
                  type="button"
                  className="ph-btn"
                  onClick={() => {
                    deleteDraftAuction(auction.code);
                    navigate("/supplier/auctions");
                  }}
                >
                  {t("supplier.auctions.deleteDraft")}
                </button>
                <Link to={`/supplier/auctions/${auction.code}/edit`} className="ph-btn">
                  {t("common.edit")}
                </Link>
                <button type="button" className="ph-btn ph-btn--primary" onClick={() => result(publishAuction(auction.code))}>
                  {t("supplier.auctions.publishAuction")}
                </button>
              </div>
            </section>
          )}
          {(auction.status === "SCHEDULED" || auction.status === "ACTIVE") && (
            <section className="ph-card bf-section">
              <h2>{auction.status === "ACTIVE" ? <>{t("supplier.auctions.takingBids")} <TimeLeft until={auction.endTime} prefix={t("supplier.auctions.endsInInline")} /></> : t("supplier.auctions.opensStartTime", { startTime: formatDateTime(auction.startTime) })}</h2>
              <div className="bf-actions">
                <button type="button" className="ph-btn ph-btn--warn" onClick={() => setAsking("cancel")}>
                  {t("supplier.auctions.cancelAuction")}
                </button>
                {auction.status === "ACTIVE" && (
                  <button type="button" className="ph-btn" onClick={() => setAsking("end")}>
                    {t("supplier.auctions.endEarly")}
                  </button>
                )}
              </div>
            </section>
          )}
          <FormProblem errors={errors} />
          <section className="ph-card bf-section">
            <h2>{t("supplier.auctions.bidsCount", { bids: bids.length })}</h2>
            {bids.length === 0 ? (
              <p className="ph-empty">{t("supplier.auctions.noBidsYet")}</p>
            ) : (
              <table className="at-table">
                <thead>
                  <tr>
                    <th>{t("common.buyer")}</th>
                    <th className="at-num">{t("common.price")}</th>
                    <th className="at-num">{t("common.quantity")}</th>
                    <th>{t("common.submitted")}</th>
                    <th>{t("common.status")}</th>
                    {choosing && <th>{t("supplier.auctions.giveKg")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {bids.map((bid) => (
                    <tr key={bid.code}>
                      <td className="at-plain">
                        {bid.buyer}
                        {bid.note && <small> · {bid.note}</small>}
                      </td>
                      <td className="at-num">{perKg(bid.price)}</td>
                      <td className="at-num">{kg(bid.quantity)}</td>
                      <td className="at-plain">{formatDateTime(bid.submittedAt)}</td>
                      <td>
                        <Pill tone={bid.status === "CONFIRMED" ? "good" : bid.status === "ACCEPTED" ? "info" : bid.status === "SUBMITTED" ? "neutral" : "muted"}>{codeLabel(bid.status)}</Pill>
                      </td>
                      {choosing && (
                        <td>
                          {["SUBMITTED", "REJECTED"].includes(bid.status) && (
                            <>
                              <input type="number" min={0} max={bid.quantity} className="sp-split" value={split[bid.code] ?? ""} onChange={(e) => setSplit({ ...split, [bid.code]: Number(e.target.value) })} aria-label={t("supplier.auctions.kilogramsFor", { buyer: bid.buyer })} />
                              {errors[bid.code] && <small className="bf-error">{errors[bid.code]}</small>}
                            </>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {choosing && bids.length > 0 && (
              <div className="bf-actions">
                <span className="ph-muted">
                  {t("supplier.auctions.chosenLeftToAllocate", { chosen: kg(chosen), remaining: kg(Math.max(0, auction.quantity - live)) })}
                </span>
                {auction.status === "PENDING_CONFIRMATION" && (
                  <button type="button" className="ph-btn" onClick={() => result(finishAuction(auction.code))}>
                    {t("supplier.auctions.finishConfirmed")}
                  </button>
                )}
                <button
                  type="button"
                  className="ph-btn ph-btn--primary"
                  onClick={() => {
                    const r = allocate(auction.code, split);
                    result(r);
                    if (r.ok) setSplit({});
                  }}
                >
                  {auction.status === "ENDED" ? t("supplier.auctions.sendResultsToBuyers") : t("supplier.auctions.offerToReplacementBids")}
                </button>
              </div>
            )}
          </section>
          {allocations.length > 0 && (
            <section className="ph-card bf-section">
              <h2>{t("supplier.auctions.results")}</h2>
              <table className="at-table">
                <tbody>
                  {allocations.map((item) => (
                    <tr key={item.id}>
                      <td className="at-plain">
                        {item.id} · {item.buyer}
                      </td>
                      <td className="at-num">
                        {kg(item.quantity)} · {vnd(item.quantity * item.price)}
                      </td>
                      <td>
                        <Pill tone={item.status === "CONFIRMED" ? "good" : item.status === "PENDING_CONFIRMATION" ? "info" : "muted"}>{item.status === "PENDING_CONFIRMATION" ? t("supplier.common.waitingForTheBuyer") : codeLabel(item.status)}</Pill>
                        {item.status === "PENDING_CONFIRMATION" && <TimeLeft until={item.deadline} prefix=" · " />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}
        </div>
        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>{t("common.terms")}</h2>
            <Facts
              items={[
                [t("common.lot"), <Link key="l" to={`/supplier/lots/${auction.lotCode}`}>{auction.lotCode}</Link>],
                [t("common.quantity"), kg(auction.quantity)],
                [t("supplier.auctions.minimumBid"), kg(auction.minBid)],
                [t("common.startingPrice"), perKg(auction.startingPrice)],
                [t("common.opens"), formatDateTime(auction.startTime)],
                [t("common.closes"), formatDateTime(auction.endTime)],
                [t("supplier.common.handover"), auction.deliveryLocation],
                [t("supplier.auctions.deliveryTerms"), auction.deliveryTerms],
                [t("common.conditions"), auction.conditions],
                [t("common.ended"), auction.endReason && dataLabel(auction.endReason)],
                [t("common.cancelled"), auction.cancelReason],
              ]}
            />
          </section>
          <History entries={auction.history} self="SUPPLIER" />
        </aside>
      </div>
      <ReasonDialog
        open={asking === "cancel"}
        title={t("supplier.common.cancelCode", { code: auction.code })}
        text={t("supplier.auctions.bidsRejectedHeldQuantityGoesBack")}
        confirmLabel={t("supplier.auctions.cancelAuction")}
        danger
        onClose={() => setAsking(null)}
        onConfirm={(reason) => {
          const r = cancelAuction(auction.code, reason);
          return r.ok ? null : r.errors;
        }}
      />
      <ReasonDialog
        open={asking === "end"}
        title={t("supplier.auctions.endNow", { code: auction.code })}
        text={t("supplier.auctions.noMoreBidsTakenChooseWinners")}
        confirmLabel={t("supplier.auctions.endAuction")}
        onClose={() => setAsking(null)}
        onConfirm={(reason) => {
          const r = endEarly(auction.code, reason);
          return r.ok ? null : r.errors;
        }}
      />
    </main>
  );
}
