// One lot on offer, as a buyer sees it (SRD02-FR-55, FR-56): the current version and what is available, its origin,
// self-declared quality with the evidence, and the terms. Lots of the trading demo open on the demo page.
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, ListPlus, Megaphone, ShieldCheck } from "lucide-react";
import { LoadFailed, Loading } from "@/components/verification/VerificationKit";
import { marketApi, useProtectedImage } from "@/lib/supply/api";
import { cropName, day, dayRange, DELIVERY_LABEL, EVIDENCE_LABEL, METHOD_LABEL, PACKAGING_LABEL, price, qty, SEASON_LABEL } from "@/lib/supply/labels";
import type { Evidence, MarketLotDetail } from "@/lib/supply/types";
import { ApiError } from "@/lib/api";
import { useResource } from "@/lib/verification/api";
import DemoLotDetailPage from "./LotDetailPage";
import { Facts, PageHead, Pill } from "./ui/parts";
import { dataLabel, serverText, t as tr } from "@/i18n";

export default function MarketLotPage() {
  const { code = "" } = useParams();
  const lot = useResource(() => marketApi.get(code).catch((error) => (error instanceof ApiError && error.status === 404 ? null : Promise.reject(error))), [code]);
  if (lot.loading && lot.data === null && !lot.error) return <main className="ph-main"><Loading label={tr("common.loadingTheLot")} /></main>;
  if (lot.error) return <main className="ph-main"><LoadFailed problem={lot.error} onRetry={() => void lot.reload()} /></main>;
  if (!lot.data) return <DemoLotDetailPage />;
  return <Detail lot={lot.data} />;
}

function Detail({ lot }: { lot: MarketLotDetail }) {
  const card = lot.card;
  const pictures = lot.evidence.filter((item) => item.evidenceType === "PRODUCT_IMAGE" || item.evidenceType === "HARVEST_MEDIA");
  const documents = lot.evidence.filter((item) => !pictures.includes(item));
  const prefill = new URLSearchParams({ crop: card.productName, variety: card.varietyName }).toString();
  const t = lot.terms;

  return (
    <main className="ph-main bf-page">
      <Link to="/buyer/market" className="ph-back">
        <ArrowLeft size={16} /> {tr("common.supplyLots")}
      </Link>
      <PageHead
        eyebrow={tr("buyer.marketLot.supplyLotVersion", { lotCode: card.lotCode, version: lot.version })}
        title={`${cropName(card.productName, card.productNameVi)} · ${dataLabel(card.varietyName)}`}
        summary={[card.supplierName, card.province, card.zoneName].filter(Boolean).join(" · ")}
        actions={
          <>
            <Link to={`/buyer/orders/new?${prefill}`} className="ph-btn ph-btn--primary">
              <ListPlus size={16} /> {tr("buyer.common.placeABuyOrder")}
            </Link>
            <Link to={`/buyer/demands/new?${prefill}`} className="ph-btn">
              <Megaphone size={16} /> {tr("buyer.common.postADemand")}
            </Link>
          </>
        }
      />

      <div className="sm-stats">
        <div className="sm-stat">
          <small>{tr("buyer.common.availableNow")}</small>
          <strong>{qty(card.availableQuantity, card.quantityUnit)}</strong>
        </div>
        <div className="sm-stat">
          <small>{tr("common.askingPrice")}</small>
          <strong>{price(card.askingPrice, card.priceUnit)}</strong>
        </div>
        <div className="sm-stat">
          <small>{tr("buyer.marketLot.ready")}</small>
          <strong>{dayRange(card.availableFrom, card.availableUntil)}</strong>
        </div>
        <div className="sm-stat">
          <small>{tr("common.minimumOrder")}</small>
          <strong>{lot.minimumOrderQuantity ? qty(lot.minimumOrderQuantity, card.quantityUnit) : tr("buyer.marketLot.anyAmount")}</strong>
        </div>
      </div>

      <div className="bf-columns">
        <div className="bf-col-main">
          {pictures.length > 0 && (
            <section className="ph-card bf-section">
              <h2>{tr("buyer.marketLot.photos")}</h2>
              <div className="sm-grid">
                {pictures.map((item) => (
                  <Picture key={item.id} lotCode={card.lotCode} item={item} />
                ))}
              </div>
            </section>
          )}

          <section className="ph-card bf-section">
            <div className="sm-section-title">
              <h2>{tr("common.quality")}</h2>
              <Pill tone="neutral">{tr("buyer.common.selfDeclared")}</Pill>
            </div>
            <p className="sm-disclaimer">{serverText(lot.disclaimer)}</p>
            <Facts
              items={[
                [tr("common.description"), lot.description],
                ...lot.quality.filter((item) => item.value).map((item): [string, string] => [item.attribute, `${item.value}${item.unit ? ` ${item.unit}` : ""}`]),
                [tr("common.packaging"), lot.packagingType ? `${PACKAGING_LABEL[lot.packagingType]}${lot.packagingSpec ? ` · ${lot.packagingSpec}` : ""}` : null],
                [tr("common.storage"), [lot.storageCondition, lot.storageTemperature].filter(Boolean).join(" · ") || null],
                [tr("common.harvest"), lot.harvestDate ? tr("buyer.marketLot.harvestedHarvestDate", { harvestDate: day(lot.harvestDate) }) : lot.expectedHarvestDate ? tr("common.expectedExpectedHarvestDate", { expectedHarvestDate: day(lot.expectedHarvestDate) }) : null],
              ]}
            />
            {lot.standards.length > 0 && (
              <div className="sm-pills">
                {lot.standards.map((standard) => (
                  <Pill key={standard.id} tone="info">
                    {tr("buyer.marketLot.selfDeclared", { name: standard.name })}
                  </Pill>
                ))}
              </div>
            )}
            {documents.length > 0 && (
              <div className="sm-files" style={{ marginTop: 12 }}>
                {documents.map((item) => (
                  <div key={item.id} className="sm-file">
                    <Pill tone="neutral">{EVIDENCE_LABEL[item.evidenceType]}</Pill>
                    <span title={item.fileName}>{item.fileName}</span>
                    <button type="button" className="ph-btn ph-btn--icon" aria-label={tr("common.openFileName", { fileName: item.fileName })} onClick={() => void marketApi.openEvidence(card.lotCode, item.id)}>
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
                [tr("common.delivery"), t?.deliveryMethod ? DELIVERY_LABEL[t.deliveryMethod] : null],
                [tr("common.handoverPlace"), t ? [t.deliveryAddress, t.deliveryWard, t.deliveryProvince].filter(Boolean).join(", ") || null : null],
                [tr("common.deliveryZone"), t?.deliveryZoneName ?? null],
                [tr("common.minimumOrder"), lot.minimumOrderQuantity ? qty(lot.minimumOrderQuantity, card.quantityUnit) : null],
                [tr("common.partialOrders"), t ? (t.partialSupplyAllowed ? tr("common.allowed") : tr("common.wholeLotOnly")) : null],
                [tr("common.offerValidUntil"), t?.offerValidUntil ? day(t.offerValidUntil) : null],
                [tr("common.priceNote"), t?.priceNote ?? null],
                [tr("common.transport"), t?.transportConditions ?? null],
                [tr("common.storageInTransport"), t?.transitStorageConditions ?? null],
                [tr("common.otherConditions"), t?.termsDescription ?? null],
              ]}
            />
          </section>
        </div>

        <aside className="bf-col-side">
          <section className="ph-card bf-section">
            <h2>{tr("common.origin")}</h2>
            <Facts
              items={[
                [tr("common.supplier"), card.supplierName],
                [tr("common.productionArea"), [lot.areaCode, lot.areaName].filter(Boolean).join(" · ")],
                [tr("common.place"), [lot.ward, card.province].filter(Boolean).join(", ") || null],
                [tr("common.productionPlan"), lot.planCode],
                [tr("common.season"), SEASON_LABEL[lot.season]],
                [tr("common.farmingMethod"), METHOD_LABEL[lot.cultivationMethod]],
                [tr("common.lot"), card.lotCode],
              ]}
            />
            {lot.puc && (
              <p className="sm-callout is-good">
                <ShieldCheck size={14} /> {tr("buyer.marketLot.growingAreaCodeVerifiedFarmoraArea", { puc: lot.puc })}
              </p>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}

function Picture({ lotCode, item }: { lotCode: string; item: Evidence }) {
  const url = useProtectedImage(item.contentType.startsWith("image/") ? marketApi.evidencePath(lotCode, item.id) : null);
  return (
    <button type="button" className="sm-lot-card" onClick={() => void marketApi.openEvidence(lotCode, item.id)} aria-label={tr("common.openFileName", { fileName: item.fileName })}>
      <div className="sm-lot-image">{url ? <img src={url} alt={item.description ?? item.fileName} /> : <span>{item.fileName}</span>}</div>
    </button>
  );
}
