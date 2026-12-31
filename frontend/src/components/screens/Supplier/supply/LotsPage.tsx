// The signed-in supplier's supply lots (SRD02-F03 → F08): drafts to finish, lots on offer with their counters,
// and lots that ended. A lot hidden for now says why.
import { Link, useSearchParams } from "react-router-dom";
import { EyeOff, Package, PackagePlus } from "lucide-react";
import { PageHead, Tabs } from "../../Buyer/ui/parts";
import { LoadFailed, Loading } from "@/components/verification/VerificationKit";
import { lotApi } from "@/lib/supply/api";
import { cropName, dayRange, price, qty } from "@/lib/supply/labels";
import type { LotStatus, LotSummary } from "@/lib/supply/types";
import { useResource } from "@/lib/verification/api";
import { Empty, LotStatusPill, Stat } from "./parts";
import { dataLabel, serverText, t } from "@/i18n";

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
        icon={Package}
        title={t("common.supplyLots")}
        summary={t("supplier.lots.realProduceOfferEachLotComes")}
        help={t("supplier.lots.createLotActivePlanDescribeQuality")}
        actions={
          <Link to="/supplier/lots/new" className="ph-btn ph-btn--primary">
            <PackagePlus size={15} /> {t("supplier.common.newLot")}
          </Link>
        }
      />

      {lots.loading && !lots.data ? (
        <Loading label={t("supplier.lots.loadingYourLots")} />
      ) : lots.error ? (
        <LoadFailed problem={lots.error} onRetry={() => void lots.reload()} />
      ) : (
        <>
          <div className="sm-stats">
            <Stat label={t("supplier.lots.onOfferToBuyers")} value={String(onOffer.length)} />
            <Stat label={t("supplier.lots.draftsToFinish")} value={String(count("drafts"))} />
            <Stat label={t("supplier.lots.heldOrSold")} value={String(list.filter((lot) => lot.reservedQuantity > 0 || lot.inTransactionQuantity > 0).length)} hint={t("supplier.lots.lotsWithCommitments")} />
            <Stat label={t("supplier.lots.hiddenForNow")} value={String(list.filter((lot) => (lot.status === "PUBLISHED" || lot.status === "PARTIALLY_RESERVED") && !lot.offering).length)} />
          </div>

          <section className="ph-card bo-panel">
            <Tabs
              panel
              label={t("supplier.lots.lotStatus")}
              value={filter}
              onChange={(id) => setParams({ tab: id }, { replace: true })}
              tabs={[
                { id: "offer", label: t("common.onOffer"), count: count("offer") },
                { id: "drafts", label: t("supplier.common.drafts"), count: count("drafts"), alert: true },
                { id: "committed", label: t("supplier.lots.committed"), count: count("committed") },
                { id: "ended", label: t("common.ended"), count: count("ended") },
                { id: "all", label: t("common.all"), count: list.length },
              ]}
            />
            {rows.length === 0 ? (
              <Empty action={list.length === 0 ? <Link to="/supplier/lots/new" className="ph-btn ph-btn--primary"><PackagePlus size={15} /> {t("supplier.lots.createYourFirstLot")}</Link> : undefined}>
                {list.length === 0 ? t("supplier.common.noSupplyLotsYet") : t("supplier.lots.noLotsHere")}
              </Empty>
            ) : (
              <div className="ph-table-scroll">
                <table className="at-table">
                  <thead>
                    <tr>
                      <th>{t("common.lot")}</th>
                      <th>{t("supplier.lots.planAndArea")}</th>
                      <th>{t("common.onOffer")}</th>
                      <th className="at-num">{t("common.available")}</th>
                      <th className="at-num">{t("common.held")}</th>
                      <th className="at-num">{t("supplier.common.sold")}</th>
                      <th>{t("common.status")}</th>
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
            {cropName(lot.productName, lot.productNameVi)} · {dataLabel(lot.varietyName)}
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
            <EyeOff size={12} /> {serverText(lot.hiddenReason)}
          </small>
        )}
      </td>
    </tr>
  );
}
