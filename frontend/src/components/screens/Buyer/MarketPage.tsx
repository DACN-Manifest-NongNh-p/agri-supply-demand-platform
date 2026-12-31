// Market: a price board where every row is a seller's offer at an asking price, with overview
// charts on top. Browsing needs no verification. A buy order placed from a row joins the next
// matching session (B3.3), where a bid at or above the ask can match.
import { useMemo } from "react";
import { OverviewDemo } from "../LandingPage/sections/Overview";
import { ChartLine, ListPlus, Megaphone } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { useBuyerData } from "./model/store";
import type { SupplyLot } from "./model/types";
import { askRows, cropStats } from "./model/prices";
import { MarketBoard } from "./sections/MarketBoard";
import { PageHead, Pill } from "./ui/parts";
import { dataLabel, t } from "@/i18n";

export function LotEvidence({ lot }: { lot: Pick<SupplyLot, "qualityEvidence" | "certifications" | "puc"> }) {
  return (
    <span className="bf-evidence">
      <Pill tone={lot.qualityEvidence === "DOCUMENT_VERIFIED" ? "good" : "neutral"}>{lot.qualityEvidence === "DOCUMENT_VERIFIED" ? t("buyer.market.qualityDocumentVerified") : t("buyer.market.qualitySelfDeclared")}</Pill>
      {lot.certifications.map((cert) => (
        <Pill key={cert} tone="info">
          {dataLabel(cert)}
        </Pill>
      ))}
      {lot.puc && <Pill tone="muted">{lot.puc}</Pill>}
    </span>
  );
}

export default function MarketPage() {
  const data = useBuyerData();
  const [params, setParams] = useSearchParams();
  const crop = params.get("crop") ?? "";

  const rows = useMemo(() => askRows(data.book, data.lots, data.prices, data.auctions), [data.book, data.lots, data.prices, data.auctions]);
  const stats = useMemo(() => cropStats(data.prices, data.book, data.buyOrders, rows), [data.prices, data.book, data.buyOrders, rows]);
  // What the buyer already has waiting for the selected product, so they can see how much is left to cover.
  const position = useMemo(() => {
    const open = data.buyOrders.filter((order) => order.crop === crop && (order.status === "OPEN" || order.status === "PARTIALLY_FILLED"));
    return { orders: open.length, kg: open.reduce((sum, order) => sum + order.remaining, 0) };
  }, [data.buyOrders, crop]);

  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={ChartLine}
        title={t("buyer.market.supplyOnFarmora")}
        summary={t("buyer.market.sellersOfferPriceHowMarketMoving")}
        demo={<OverviewDemo />}
        help={t("buyer.market.eachRowSellersOfferAskingPrice")}
        actions={
          <>
            <Link to={`/buyer/orders/new${crop ? `?crop=${encodeURIComponent(crop)}` : ""}`} className="ph-btn ph-btn--primary">
              <ListPlus size={16} /> {t("buyer.common.placeABuyOrder")}
            </Link>
            <Link to={`/buyer/demands/new${crop ? `?crop=${encodeURIComponent(crop)}` : ""}`} className="ph-btn">
              <Megaphone size={16} /> {t("buyer.common.postADemand")}
            </Link>
          </>
        }
      />

      <MarketBoard rows={rows} stats={stats} crop={crop} onCrop={(name) => setParams(name ? { crop: name } : {})} position={position} />
    </main>
  );
}
