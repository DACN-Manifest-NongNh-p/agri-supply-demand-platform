import { useState } from "react";
import { ArrowLeft, Clock, MapPin, Pencil, Plus, Star, Trash2, User } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AddressForm } from "./sections/AddressForm";
import type { DeliveryAddress } from "./data/mockBuyer";
import { addAddress, makeDefaultAddress, removeAddress, updateAddress, useBuyerData } from "./model/store";
import { t } from "@/i18n";

/** Only same-app paths are followed after saving. */
function safeReturn(value: string | null) {
  return value && value.startsWith("/buyer") ? value : null;
}

function PointCard({ address, isDefault, onEdit }: { address: DeliveryAddress; isDefault: boolean; onEdit: () => void }) {
  const { addresses } = useBuyerData();
  return (
    <li className="bu-point">
      <div className="bu-point-main">
        <p className="bu-point-title">
          <strong>{address.label}</strong>
          {isDefault && <span className="bu-point-default">{t("common.default")}</span>}
        </p>
        <p className="bu-address-line">
          <MapPin size={13} aria-hidden="true" /> {[address.street, address.ward, address.district, address.province].filter(Boolean).join(", ")}
        </p>
        <p className="bu-address-meta">
          <span>
            <User size={12} aria-hidden="true" /> {address.contactName} · {address.phone}
          </span>
          <span>
            <Clock size={12} aria-hidden="true" /> {t("buyer.deliveryPoints.receivesReceivingHours", { receivingHours: address.receivingHours })}
          </span>
        </p>
        {address.note && <p className="bu-point-note">{address.note}</p>}
      </div>
      <div className="bu-point-actions">
        <button type="button" className="ph-btn" onClick={onEdit}>
          <Pencil size={14} /> {t("common.edit")}
        </button>
        {!isDefault && (
          <button type="button" className="ph-btn" onClick={() => makeDefaultAddress(address.id)}>
            <Star size={14} /> {t("buyer.deliveryPoints.makeDefault")}
          </button>
        )}
        <button
          type="button"
          className="ph-btn ph-btn--icon"
          aria-label={t("common.removeLabel", { label: address.label })}
          title={addresses.length === 1 ? t("buyer.deliveryPoints.keepLeastOneDeliveryPoint") : t("common.removeLabel", { label: address.label })}
          disabled={addresses.length === 1}
          onClick={() => removeAddress(address.id)}
        >
          <Trash2 size={15} />
        </button>
      </div>
    </li>
  );
}

/** Where the buyer receives goods; demands and buy orders pick one as their delivery location. */
export default function DeliveryPointsPage() {
  const { addresses } = useBuyerData();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const returnTo = safeReturn(params.get("returnTo"));
  const [adding, setAdding] = useState(params.get("add") === "1");
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <main className="ph-main bu-company">
      <Link to={returnTo ?? "/buyer"} state={returnTo ? { resume: true } : undefined} className="ph-back">
        <ArrowLeft size={16} /> {returnTo ? t("buyer.deliveryPoints.backToYourForm") : t("common.backToHome")}
      </Link>

      <section className="ph-page-head ph-page-head--icon">
        <div>
          <h1>
            <span className="ph-title-icon" aria-hidden="true">
              <MapPin size={22} />
            </span>
            {t("buyer.common.deliveryPoints")}
          </h1>
          <p className="ph-hello-summary">
            {t("buyer.deliveryPoints.demandsBuyOrdersTakeDeliveryLocation")}
            <Link to="/buyer/company">{t("buyer.deliveryPoints.businessProfile")}</Link>.
          </p>
        </div>
      </section>

      <section className="ph-card" aria-labelledby="points-title">
        <div className="ph-section-head">
          <div>
            <h2 id="points-title">{t("buyer.deliveryPoints.savedPoints")}</h2>
            <p className="ph-section-sub">{t("buyer.deliveryPoints.defaultPickedFirstNewDemandsBuy")}</p>
          </div>
          {!adding && (
            <button type="button" className="ph-btn ph-btn--primary" onClick={() => setAdding(true)}>
              <Plus size={16} /> {t("buyer.deliveryPoints.addDeliveryPoint")}
            </button>
          )}
        </div>

        {adding && (
          <div className="bu-point-editor">
            <h3>{t("buyer.deliveryPoints.newDeliveryPoint")}</h3>
            <AddressForm
              submitLabel={returnTo ? t("buyer.deliveryPoints.saveAndUseIt") : t("buyer.deliveryPoints.saveDeliveryPoint")}
              onCancel={() => (returnTo ? navigate(returnTo, { state: { resume: true } }) : setAdding(false))}
              onSave={(address) => {
                const id = addAddress(address);
                setAdding(false);
                // Coming from a demand: go back with the new point selected.
                if (returnTo) navigate(returnTo, { state: { resume: true, addressId: id } });
              }}
            />
          </div>
        )}

        <ul className="bu-points">
          {addresses.map((address, index) =>
            editing === address.id ? (
              <li key={address.id} className="bu-point-editor">
                <h3>{t("buyer.deliveryPoints.editLabel", { label: address.label })}</h3>
                <AddressForm
                  address={address}
                  submitLabel={t("common.saveChanges")}
                  onCancel={() => setEditing(null)}
                  onSave={(changed) => {
                    updateAddress({ ...changed, id: address.id });
                    setEditing(null);
                  }}
                />
              </li>
            ) : (
              <PointCard key={address.id} address={address} isDefault={index === 0} onEdit={() => setEditing(address.id)} />
            ),
          )}
        </ul>
      </section>
    </main>
  );
}
