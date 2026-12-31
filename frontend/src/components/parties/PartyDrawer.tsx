import type { ReactNode } from "react";
import { BadgeCheck, Building2, Lock, Mail, MapPin, MessageCircle, Phone, Star, X } from "lucide-react";
import { Dialog, Heading } from "react-aria-components";
import { useNavigate } from "react-router-dom";
import { AreaModal } from "@/components/ui/AreaModal";
import { findParty, partyId, publicView, useParties, type Party } from "@/lib/parties";
import { STAGES, stageOf, useFulfilmentState } from "@/lib/fulfilmentStore";
import { openConversation } from "@/lib/messageStore";
import { PROFILE_FIELD_LABEL } from "@/components/profile/profileStore";
import { producerProfile } from "@/components/screens/Buyer/data/producers";
import { formatKg, formatVnd } from "@/lib/format";
import { usePartyParam } from "./usePartyParam";
import "@/components/parties/parties.css";
import { dataLabel, t } from "@/i18n";

type Viewer = { area: "supplier" | "buyer" | "coordinator"; /** The viewer's own business name (not for the coordinator). */ self?: string };

/**
 * Who a buyer or supplier is, as the viewer may see them: what they chose to publish, the transactions
 * between the two, and a way to message them. Private details open up once the two have a
 * confirmed order; the coordinator always sees everything. Opened by ?party=role:id (PartyLink).
 */
export function PartyDrawer({ viewer: asViewer, extra }: { viewer: Viewer; extra?: (party: Party) => ReactNode }) {
  const { id, close } = usePartyParam();
  const parties = useParties();
  const { records } = useFulfilmentState();
  const navigate = useNavigate();
  const party = id ? findParty(id, parties) : undefined;

  if (!party) return null;

  // Opened from your own profile ("Preview my card"): show exactly what others see, nothing else.
  const preview = Boolean(asViewer.self && partyId(asViewer.self) === party.id);
  const viewer: Viewer = preview ? { area: asViewer.area } : asViewer;

  const supplierName = party.role === "supplier" ? party.name : viewer.self;
  const buyerName = party.role === "buyer" ? party.name : viewer.self;
  const between =
    supplierName && buyerName && viewer.area !== "coordinator" && !preview
      ? Object.values(records)
          .filter((record) => record.tx.supplier === supplierName && record.tx.buyer === buyerName)
          .sort((a, b) => b.tx.createdAt - a.tx.createdAt)
      : [];
  // Contact details open up once the two have an active contract (B4).
  const partners = between.some((record) => record.contract?.status === "ACTIVE");
  const shown = !preview && (viewer.area === "coordinator" || partners) ? { ...party, hidden: [] } : publicView(party);
  const track = party.role === "supplier" ? producerProfile(party.name) : undefined;

  const message = () => {
    if (!supplierName || !buyerName) return;
    const conversation = openConversation(supplierName, buyerName);
    close();
    navigate(`/${viewer.area}/messages?c=${conversation}`);
  };

  return (
    <AreaModal open onClose={close} placement="side" overlayClassName="pt-overlay" className="pt-drawer">
      <Dialog className="pt-drawer-panel">
        <header className="pt-head">
          <div>
            <p className="pt-kicker">{party.role === "buyer" ? t("common.buyer") : t("common.supplier")} · {dataLabel(shown.type)}</p>
            <Heading slot="title">
              {shown.name} {party.verified && <BadgeCheck size={18} className="pt-verified" aria-label={t("parties.verifiedByFarmora")} />}
            </Heading>
            {shown.region && (
              <p className="ph-muted">
                <MapPin size={14} /> {shown.region}
              </p>
            )}
          </div>
          <button type="button" className="ord-notice-close" aria-label={t("common.close")} onClick={close}>
            <X size={18} />
          </button>
        </header>

        {preview && <p className="pt-private">{t("parties.howBuyersSuppliersSeeCardPrivate")}</p>}

        <dl className="pt-stats">
          <div>
            <dt>{t("common.onFarmoraSince")}</dt>
            <dd>{party.memberSince}</dd>
          </div>
          <div>
            <dt>{t("parties.completedOrders")}</dt>
            <dd>{party.completedOrders}</dd>
          </div>
          <div>
            <dt>{t("parties.rating")}</dt>
            <dd>
              {party.rating ? (
                <>
                  <Star size={14} className="pt-star" /> {party.rating.toFixed(1)} <small>({party.ratingCount})</small>
                </>
              ) : (
                t("common.new")
              )}
            </dd>
          </div>
          {track && (
            <div>
              <dt>{t("common.onTime")}</dt>
              <dd>{track.onTimeRate}%</dd>
            </div>
          )}
        </dl>

        {viewer.area !== "coordinator" && supplierName && buyerName && (
          <div className="pt-actions">
            <button type="button" className="ph-btn ph-btn--primary" onClick={message}>
              <MessageCircle size={16} /> {t("common.message")}
            </button>
            {extra?.(party)}
          </div>
        )}
        {viewer.area === "coordinator" && !preview && extra && <div className="pt-actions">{extra(party)}</div>}

        <section className="pt-section" aria-labelledby="pt-contact">
          <h3 id="pt-contact">{t("common.contact")}</h3>
          <ul className="pt-facts">
            {shown.contactName && (
              <li>
                <Building2 size={14} /> {shown.contactName}
                {shown.title && <span className="ph-muted"> · {dataLabel(shown.title)}</span>}
              </li>
            )}
            {shown.email && (
              <li>
                <Mail size={14} /> {shown.email}
              </li>
            )}
            {shown.phone && (
              <li>
                <Phone size={14} /> {shown.phone}
              </li>
            )}
            {shown.address && (
              <li>
                <MapPin size={14} /> {shown.address}
              </li>
            )}
            {shown.website && <li>🌐 {shown.website}</li>}
            {shown.taxId && <li>{t("parties.taxNo", { taxId: shown.taxId })}</li>}
          </ul>
          {shown.hidden.length > 0 && (
            <p className="pt-private">
              <Lock size={13} /> {t("parties.keptPrivateSharedOnceContractTogether", { hidden: shown.hidden.map((field) => PROFILE_FIELD_LABEL[field].toLowerCase()).join(", ") })}
            </p>
          )}
        </section>

        {(shown.about || shown.products.length > 0 || shown.volume || shown.certifications.length > 0 || shown.hectares !== null) && (
          <section className="pt-section" aria-labelledby="pt-about">
            <h3 id="pt-about">{t("common.about")}</h3>
            {shown.about && <p>{shown.about}</p>}
            <ul className="pt-facts">
              {shown.products.length > 0 && <li>{party.role === "buyer" ? t("parties.buys") : t("parties.grows")}: {shown.products.join(", ")}</li>}
              {shown.volume && <li>{t("parties.typicalVolume", { volume: shown.volume })}</li>}
              {shown.hectares !== null && <li>{t("parties.growingAreaHa", { hectares: shown.hectares })}</li>}
              {shown.certifications.length > 0 && <li>{t("parties.certifications", { certifications: shown.certifications.join(", ") })}</li>}
            </ul>
          </section>
        )}

        {viewer.area !== "coordinator" && !preview && (
          <section className="pt-section" aria-labelledby="pt-history">
            <h3 id="pt-history">{t("parties.yourTransactionsTogether")}</h3>
            {between.length === 0 ? (
              <p className="ph-muted">{t("parties.noTransactionsTogetherYet")}</p>
            ) : (
              <ul className="pt-history">
                {between.map((record) => (
                  <li key={record.tx.code}>
                    <span>
                      {t("parties.atKg", { code: record.tx.code, quantity: formatKg(record.tx.quantity), crop: dataLabel(record.tx.crop).toLowerCase(), price: formatVnd(record.tx.price) })}
                    </span>
                    <span className="ph-muted">{STAGES.find((stage) => stage.id === stageOf(record))?.label}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {track && track.reviews.length > 0 && (
          <section className="pt-section" aria-labelledby="pt-reviews">
            <h3 id="pt-reviews">{t("parties.whatBuyersSay")}</h3>
            <ul className="pt-reviews">
              {track.reviews.map((review) => (
                <li key={review.buyer + review.daysAgo}>
                  <p>“{review.text}”</p>
                  <small className="ph-muted">
                    {t("parties.daysAgo", { buyer: review.buyer, rating: "★".repeat(review.rating), daysAgo: review.daysAgo })}
                  </small>
                </li>
              ))}
            </ul>
          </section>
        )}
      </Dialog>
    </AreaModal>
  );
}
