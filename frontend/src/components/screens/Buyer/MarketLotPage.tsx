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

export default function MarketLotPage() {
  const { code = "" } = useParams();
  const lot = useResource(() => marketApi.get(code).catch((error) => (error instanceof ApiError && error.status === 404 ? null : Promise.reject(error))), [code]);
  if (lot.loading && lot.data === null && !lot.error) return <main className="ph-main"><Loading label="Loading the lot…" /></main>;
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
        <ArrowLeft size={16} /> Supply lots
      </Link>
      <PageHead
        eyebrow={`Supply lot ${card.lotCode} · version ${lot.version}`}
        title={`${cropName(card.productName, card.productNameVi)} · ${card.varietyName}`}
        summary={[card.supplierName, card.province, card.zoneName].filter(Boolean).join(" · ")}
        actions={
          <>
            <Link to={`/buyer/orders/new?${prefill}`} className="ph-btn ph-btn--primary">
              <ListPlus size={16} /> Place a buy order
            </Link>
            <Link to={`/buyer/demands/new?${prefill}`} className="ph-btn">
              <Megaphone size={16} /> Post a demand
            </Link>
          </>
        }
      />

      <div className="sm-stats">
        <div className="sm-stat">
          <small>Available now</small>
          <strong>{qty(card.availableQuantity, card.quantityUnit)}</strong>
        </div>
        <div className="sm-stat">
          <small>Asking price</small>
          <strong>{price(card.askingPrice, card.priceUnit)}</strong>
        </div>
        <div className="sm-stat">
          <small>Ready</small>
          <strong>{dayRange(card.availableFrom, card.availableUntil)}</strong>
        </div>
        <div className="sm-stat">
          <small>Minimum order</small>
          <strong>{lot.minimumOrderQuantity ? qty(lot.minimumOrderQuantity, card.quantityUnit) : "Any amount"}</strong>
        </div>
      </div>

      <div className="bf-columns">
        <div className="bf-col-main">
          {pictures.length > 0 && (
            <section className="ph-card bf-section">
              <h2>Photos</h2>
              <div className="sm-grid">
                {pictures.map((item) => (
                  <Picture key={item.id} lotCode={card.lotCode} item={item} />
                ))}
              </div>
            </section>
          )}

          <section className="ph-card bf-section">
            <div className="sm-section-title">
              <h2>Quality</h2>
              <Pill tone="neutral">Self-declared</Pill>
            </div>
            <p className="sm-disclaimer">{lot.disclaimer}</p>
            <Facts
              items={[
                ["Description", lot.description],
                ...lot.quality.filter((item) => item.value).map((item): [string, string] => [item.attribute, `${item.value}${item.unit ? ` ${item.unit}` : ""}`]),
                ["Packaging", lot.packagingType ? `${PACKAGING_LABEL[lot.packagingType]}${lot.packagingSpec ? ` · ${lot.packagingSpec}` : ""}` : null],
                ["Storage", [lot.storageCondition, lot.storageTemperature].filter(Boolean).join(" · ") || null],
                ["Harvest", lot.harvestDate ? `Harvested ${day(lot.harvestDate)}` : lot.expectedHarvestDate ? `Expected ${day(lot.expectedHarvestDate)}` : null],
              ]}
            />
            {lot.standards.length > 0 && (
              <div className="sm-pills">
                {lot.standards.map((standard) => (
                  <Pill key={standard.id} tone="info">
                    {standard.name} · self-declared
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
                    <button type="button" className="ph-btn ph-btn--icon" aria-label={`Open ${item.fileName}`} onClick={() => void marketApi.openEvidence(card.lotCode, item.id)}>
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
                ["Delivery", t?.deliveryMethod ? DELIVERY_LABEL[t.deliveryMethod] : null],
                ["Handover place", t ? [t.deliveryAddress, t.deliveryWard, t.deliveryProvince].filter(Boolean).join(", ") || null : null],
                ["Delivery zone", t?.deliveryZoneName ?? null],
                ["Minimum order", lot.minimumOrderQuantity ? qty(lot.minimumOrderQuantity, card.quantityUnit) : null],
                ["Partial orders", t ? (t.partialSupplyAllowed ? "Allowed" : "Whole lot only") : null],
                ["Offer valid until", t?.offerValidUntil ? day(t.offerValidUntil) : null],
                ["Price note", t?.priceNote ?? null],
                ["Transport", t?.transportConditions ?? null],
                ["Storage in transport", t?.transitStorageConditions ?? null],
                ["Other conditions", t?.termsDescription ?? null],
              ]}
            />
          </section>
        </div>

        <aside className="bf-col-side">
          <section className="ph-card bf-section">
            <h2>Origin</h2>
            <Facts
              items={[
                ["Supplier", card.supplierName],
                ["Production area", [lot.areaCode, lot.areaName].filter(Boolean).join(" · ")],
                ["Place", [lot.ward, card.province].filter(Boolean).join(", ") || null],
                ["Production plan", lot.planCode],
                ["Season", SEASON_LABEL[lot.season]],
                ["Farming method", METHOD_LABEL[lot.cultivationMethod]],
                ["Lot", card.lotCode],
              ]}
            />
            {lot.puc && (
              <p className="sm-callout is-good">
                <ShieldCheck size={14} /> Growing-area code {lot.puc}, verified by Farmora with the area.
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
    <button type="button" className="sm-lot-card" onClick={() => void marketApi.openEvidence(lotCode, item.id)} aria-label={`Open ${item.fileName}`}>
      <div className="sm-lot-image">{url ? <img src={url} alt={item.description ?? item.fileName} /> : <span>{item.fileName}</span>}</div>
    </button>
  );
}
