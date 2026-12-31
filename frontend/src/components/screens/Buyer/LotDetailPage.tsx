// One published supply lot: origin, quality evidence, what is still available, and the ways to buy
// from it. The buyer never takes kilograms off a lot directly (no reserve, no lock): quantity is only
// held once a mechanism produces a result (B3 §9.1).
import { ArrowLeft, Gavel, ListPlus, Megaphone } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { PartyLink } from "@/components/parties/PartyLink";
import { AUCTION_LABEL, GRADE_LABEL, zoneLabel } from "./model/catalog";
import { useBuyerData } from "./model/store";
import { formatDateRange, formatDateTime } from "./model/time";
import { LotEvidence } from "./MarketPage";
import { PriceTable } from "./sections/PriceBoard";
import { Facts, PageHead, Pill } from "./ui/parts";
import { kg, perKg } from "./ui/format";
import { AUCTION_TONE } from "./ui/tones";
import { dataLabel, t } from "@/i18n";

const LOT_STATUS = {
  PUBLISHED: t("common.open"),
  PARTIALLY_RESERVED: t("common.partlyReserved"),
  FULLY_RESERVED: t("common.fullyReserved"),
  IN_TRANSACTION: t("common.inTransaction"),
  EXPIRED: t("common.expired"),
} as const;

export default function LotDetailPage() {
  const { code } = useParams();
  const data = useBuyerData();
  const lot = data.lots.find((item) => item.code === code);
  if (!lot) {
    return (
      <main className="ph-main">
        <Link to="/buyer/market" className="ph-back">
          <ArrowLeft size={16} /> {t("common.market")}
        </Link>
        <p className="ph-empty">{t("common.lot")} {code} {t("common.wasNotFound")}</p>
      </main>
    );
  }
  const auctions = data.auctions.filter((item) => item.lotCode === lot.code);
  const reserved = lot.quantity - lot.available;
  const prefill = new URLSearchParams({ crop: lot.crop, variety: lot.variety }).toString();

  return (
    <main className="ph-main bf-page">
      <Link to={`/buyer/market?crop=${encodeURIComponent(lot.crop)}`} className="ph-back">
        <ArrowLeft size={16} /> {t("common.market")}
      </Link>
      <PageHead
        eyebrow={t("common.supplyLotCode", { code: lot.code })}
        title={`${dataLabel(lot.crop)} · ${dataLabel(lot.variety)}`}
        summary={
          <>
            <PartyLink name={lot.supplier} role="supplier" /> · {lot.region}
          </>
        }
        actions={<Pill tone={lot.status === "FULLY_RESERVED" || lot.status === "EXPIRED" ? "muted" : "info"}>{LOT_STATUS[lot.status]}</Pill>}
      />

      <div className="bf-columns">
        <div className="bf-col-main">
          <section className="ph-card bf-section">
            <h2>{t("buyer.lotDetail.aboutThisLot")}</h2>
            <LotEvidence lot={lot} />
            <Facts
              items={[
                [t("common.grade"), GRADE_LABEL[lot.grade]],
                [t("buyer.lotDetail.qualityEvidence"), lot.qualityEvidence === "DOCUMENT_VERIFIED" ? t("buyer.lotDetail.checkedAgainstDocumentsFarmora") : t("buyer.lotDetail.declaredSupplierNotYetChecked")],
                [t("buyer.lotDetail.productionUnit"), lot.puc ?? t("buyer.lotDetail.notRegistered")],
                [t("buyer.lotDetail.supplyWindow"), formatDateRange(lot.availableFrom, lot.availableUntil)],
                [t("buyer.common.shipsFrom"), zoneLabel(lot.zone)],
              ]}
            />
            <div className="bf-meter" aria-label={t("buyer.lotDetail.ofAvailable", { available: kg(lot.available), quantity: kg(lot.quantity) })}>
              <span style={{ width: `${(reserved / lot.quantity) * 100}%` }} />
            </div>
            <p className="ph-muted">
              <strong>{kg(lot.available)}</strong> {t("buyer.lotDetail.availableHeldAuctionsSellOrdersResults", { quantity: kg(lot.quantity), reserved: kg(reserved) })}
            </p>
          </section>

          <section className="ph-card bf-section">
            <h2>{t("buyer.lotDetail.auctionsOnThisLot")}</h2>
            {auctions.length === 0 ? (
              <p className="ph-muted">{t("buyer.lotDetail.supplierNotPutLotUpAuction")}</p>
            ) : (
              <ul className="bf-rows">
                {auctions.map((auction) => (
                  <li key={auction.code}>
                    <Link to={`/buyer/auctions/${auction.code}`} className="bf-row">
                      <span>
                        <strong>{auction.name}</strong>
                        <small>
                          {t("buyer.lotDetail.startingEnds", { quantity: kg(auction.quantity), startingPrice: perKg(auction.startingPrice), endedAt: formatDateTime(auction.endedAt ?? auction.endTime) })}
                        </small>
                      </span>
                      <Pill tone={AUCTION_TONE[auction.status]}>{AUCTION_LABEL[auction.status]}</Pill>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="ph-card bf-section">
            <h2>{t("buyer.lotDetail.recentClearingPricesFor", { crop: dataLabel(lot.crop).toLowerCase() })}</h2>
            <PriceTable prices={data.prices.filter((price) => price.crop === lot.crop)} />
          </section>
        </div>

        <aside className="bf-col-side">
          <div className="ph-card bf-sticky">
            <h2>{t("buyer.lotDetail.buyFromThisSupply")}</h2>
            <p className="ph-muted">{t("buyer.lotDetail.chooseHowWantTradeLotsQuantity")}</p>
            <div className="bf-stack">
              <Link to={`/buyer/orders/new?${prefill}&grade=${lot.grade}`} className="ph-btn ph-btn--primary">
                <ListPlus size={16} /> {t("buyer.common.placeABuyOrder")}
              </Link>
              <small className="ph-muted">{t("buyer.lotDetail.matchedNextSessionOneMarketPrice")}</small>
              <Link to={`/buyer/demands/new?${prefill}`} className="ph-btn">
                <Megaphone size={16} /> {t("buyer.common.postADemand")}
              </Link>
              <small className="ph-muted">{t("buyer.lotDetail.suppliersSendProposalsDeadlineChooseNegotiate")}</small>
              {auctions.some((item) => item.status === "ACTIVE") && (
                <Link to={`/buyer/auctions/${auctions.find((item) => item.status === "ACTIVE")!.code}`} className="ph-btn">
                  <Gavel size={16} /> {t("buyer.lotDetail.bidInTheAuction")}
                </Link>
              )}
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
