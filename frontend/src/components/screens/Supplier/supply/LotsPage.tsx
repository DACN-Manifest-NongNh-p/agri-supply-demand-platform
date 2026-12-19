// The signed-in supplier's supply lots (SRD02-F03 → F08): drafts to finish, lots on offer with their counters,
// and lots that ended. A lot hidden for now says why.
import { Link, useSearchParams } from "react-router-dom";
import { EyeOff, PackagePlus } from "lucide-react";
import { PageHead, Tabs } from "../../Buyer/ui/parts";
import { LoadFailed, Loading } from "@/components/verification/VerificationKit";
import { lotApi } from "@/lib/supply/api";
import { cropName, dayRange, price, qty } from "@/lib/supply/labels";
import type { LotStatus, LotSummary } from "@/lib/supply/types";
import { useResource } from "@/lib/verification/api";
import { Empty, LotStatusPill, Stat } from "./parts";

type Filter = "offer" | "drafts" | "committed" | "ended" | "all";

const GROUP: Record<LotStatus, Filter> = {
  DRAFT: "drafts",
  PUBLISHED: "offer",
  PARTIALLY_RESERVED: "offer",
  FULLY_RESERVED: "committed",
  IN_TRANSACTION: "committed",
  COMPLETED: "ended",
  CANCELLED: "ended",
  EXPIRED: "ended",
};

export default function LotsPage() {
  const lots = useResource(() => lotApi.list(), []);
  const [params, setParams] = useSearchParams();
  const list = lots.data ?? [];
  const filter = (params.get("tab") ?? (list.some((lot) => lot.status === "DRAFT") && !list.some((lot) => GROUP[lot.status] === "offer") ? "drafts" : "offer")) as Filter;
  const count = (group: Filter) => list.filter((lot) => GROUP[lot.status] === group).length;
  const rows = list.filter((lot) => filter === "all" || GROUP[lot.status] === filter);
  const onOffer = list.filter((lot) => lot.offering);

  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Supply · Supply lots"
        title="Supply lots"
        summary="Real produce you offer: each lot comes from a production plan and carries its quality, evidence and terms."
        help="Create a lot from an active plan, describe its quality with a photo and any certificates, set the handover terms, then publish. Buyers only see lots that are published, before their deadline, with a verified area and supplier. Once part of a lot is held or sold, its quality and handover terms are locked."
        actions={
          <Link to="/supplier/lots/new" className="ph-btn ph-btn--primary">
            <PackagePlus size={15} /> New lot
          </Link>
        }
      />

      {lots.loading && !lots.data ? (
        <Loading label="Loading your lots…" />
      ) : lots.error ? (
        <LoadFailed problem={lots.error} onRetry={() => void lots.reload()} />
      ) : (
        <>
          <div className="sm-stats">
            <Stat label="On offer to buyers" value={String(onOffer.length)} />
            <Stat label="Drafts to finish" value={String(count("drafts"))} />
            <Stat label="Held or sold" value={String(list.filter((lot) => lot.reservedQuantity > 0 || lot.inTransactionQuantity > 0).length)} hint="lots with commitments" />
            <Stat label="Hidden for now" value={String(list.filter((lot) => (lot.status === "PUBLISHED" || lot.status === "PARTIALLY_RESERVED") && !lot.offering).length)} />
          </div>

          <section className="ph-card bo-panel">
            <Tabs
              panel
              label="Lot status"
              value={filter}
              onChange={(id) => setParams({ tab: id }, { replace: true })}
              tabs={[
                { id: "offer", label: "On offer", count: count("offer") },
                { id: "drafts", label: "Drafts", count: count("drafts"), alert: true },
                { id: "committed", label: "Committed", count: count("committed") },
                { id: "ended", label: "Ended", count: count("ended") },
                { id: "all", label: "All", count: list.length },
              ]}
            />
            {rows.length === 0 ? (
              <Empty action={list.length === 0 ? <Link to="/supplier/lots/new" className="ph-btn ph-btn--primary"><PackagePlus size={15} /> Create your first lot</Link> : undefined}>
                {list.length === 0 ? "No supply lots yet." : "No lots here."}
              </Empty>
            ) : (
              <div className="ph-table-scroll">
                <table className="at-table">
                  <thead>
                    <tr>
                      <th>Lot</th>
                      <th>Plan · area</th>
                      <th>On offer</th>
                      <th className="at-num">Available</th>
                      <th className="at-num">Held</th>
                      <th className="at-num">Sold</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>{rows.map((lot) => <LotRow key={lot.id} lot={lot} />)}</tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function LotRow({ lot }: { lot: LotSummary }) {
  const draft = lot.status === "DRAFT";
  const hidden = !lot.offering && (lot.status === "PUBLISHED" || lot.status === "PARTIALLY_RESERVED");
  return (
    <tr>
      <td>
        <Link to={draft ? `/supplier/lots/${lot.id}/edit` : `/supplier/lots/${lot.id}`} className="at-product">
          <strong>{lot.lotCode}</strong>
          <span>
            {cropName(lot.productName, lot.productNameVi)} · {lot.varietyName}
            {lot.askingPrice ? ` · ${price(lot.askingPrice)}` : ""}
          </span>
        </Link>
      </td>
      <td className="at-plain">
        {lot.planCode}
        {lot.areaName && (
          <>
            <br />
            <small>{lot.areaName}</small>
          </>
        )}
      </td>
      <td className="at-plain">{lot.availableFrom ? dayRange(lot.availableFrom, lot.availableUntil) : "—"}</td>
      <td className="at-num">{draft ? "—" : qty(lot.availableQuantity, lot.quantityUnit)}</td>
      <td className="at-num">{draft ? "—" : qty(lot.reservedQuantity, lot.quantityUnit)}</td>
      <td className="at-num">{draft ? "—" : qty(lot.inTransactionQuantity, lot.quantityUnit)}</td>
      <td>
        <LotStatusPill status={lot.status} />
        {hidden && (
          <small className="bf-hint">
            <EyeOff size={12} /> {lot.hiddenReason}
          </small>
        )}
      </td>
    </tr>
  );
}
