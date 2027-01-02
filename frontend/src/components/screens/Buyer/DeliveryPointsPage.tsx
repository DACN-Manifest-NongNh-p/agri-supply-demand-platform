// BUY-03: the buyer's warehouses. The purchase forms pick one as the delivery place; the first is the default.
import { useState } from "react";
import { ArrowLeft, MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/farmora/dialogs";
import { DetailList, EmptyState, SectionCard } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { ToneBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import { formatAddress, type DeliveryAddress } from "./data/mockBuyer";
import { zoneForProvince, zoneLabel } from "./model/catalog";
import { addAddress, makeDefaultAddress, removeAddress, updateAddress, useBuyerData } from "./model/store";
import { AddressDialog } from "./sections/AddressForm";

/** Only pages of the buyer's own area are followed after saving. */
const safeReturn = (value: string | null) => (value && /^\/buyer(?:[/?#]|$)/.test(value) ? value : null);

function WarehouseCard({ address, isDefault, only, onEdit }: { address: DeliveryAddress; isDefault: boolean; only: boolean; onEdit: () => void }) {
  const zone = zoneForProvince(address.province);
  return (
    <SectionCard
      title={address.label}
      tone={isDefault ? "soft" : undefined}
      description={
        <span className="flex items-start gap-1.5">
          <MapPin aria-hidden className="mt-1 size-4 shrink-0" /> {formatAddress(address)}
        </span>
      }
      action={isDefault && <ToneBadge tone="success">{t("common.default")}</ToneBadge>}
    >
      <div className="flex h-full flex-col gap-4">
        <DetailList
          items={[
            [t("buyer.deliveryPoints.zone"), zone ? zoneLabel(zone) : t("buyer.deliveryPoints.noZone")],
            [t("buyer.deliveryPoints.storekeeper"), address.contactName],
            [t("common.phone"), address.phone],
            [t("buyer.deliveryPoints.receivingHours"), address.receivingHours],
            ...(address.note ? ([[t("common.note"), address.note]] as [string, string][]) : []),
          ]}
        />
        <div className="mt-auto flex flex-wrap items-center gap-2 border-t pt-4">
          <Button variant="outline" onClick={onEdit}>
            <Pencil /> {t("common.edit")}
          </Button>
          {!isDefault && (
            <Button variant="outline" onClick={() => makeDefaultAddress(address.id)}>
              <Star /> {t("buyer.deliveryPoints.makeDefault")}
            </Button>
          )}
          {only ? (
            <p className="text-sm text-muted-foreground">{t("buyer.deliveryPoints.keepOne")}</p>
          ) : (
            <ConfirmDialog
              danger
              trigger={
                <Button variant="outline">
                  <Trash2 /> {t("buyer.deliveryPoints.delete")}
                </Button>
              }
              title={t("buyer.deliveryPoints.deleteTitle")}
              description={t("buyer.deliveryPoints.deleteEffect")}
              facts={[
                [t("buyer.addressForm.name"), address.label],
                [t("common.address"), formatAddress(address)],
              ]}
              confirmLabel={t("buyer.deliveryPoints.deleteWarehouse")}
              onConfirm={() => {
                removeAddress(address.id);
                toast.success(t("buyer.deliveryPoints.deleted"));
              }}
            />
          )}
        </div>
      </div>
    </SectionCard>
  );
}

export default function DeliveryPointsPage() {
  const { addresses } = useBuyerData();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const returnTo = safeReturn(params.get("returnTo"));
  const [editing, setEditing] = useState<DeliveryAddress | "new" | null>(params.get("add") === "1" ? "new" : null);

  const addButton = (
    <Button onClick={() => setEditing("new")}>
      <Plus /> {t("buyer.deliveryPoints.add")}
    </Button>
  );
  const save = (address: Omit<DeliveryAddress, "id">) => {
    if (editing && editing !== "new") {
      updateAddress({ ...address, id: editing.id });
      toast.success(t("buyer.deliveryPoints.saved"));
    } else {
      const addressId = addAddress(address);
      toast.success(t("buyer.deliveryPoints.added"));
      // Coming from a purchase form: back to it, with the new warehouse selected.
      if (returnTo) return navigate(returnTo, { state: { resume: true, addressId } });
    }
    setEditing(null);
  };

  return (
    <main className="ph-main bf-page">
      {returnTo && (
        <Button asChild variant="ghost" className="mt-4 self-start">
          <Link to={returnTo} state={{ resume: true }}>
            <ArrowLeft /> {t("buyer.deliveryPoints.backToForm")}
          </Link>
        </Button>
      )}
      <PageHeader title={t("buyer.deliveryPoints.title")} accent={t("buyer.deliveryPoints.accent")} description={`${t("buyer.deliveryPoints.reuse")} ${t("buyer.deliveryPoints.savedHere")}`} actions={addresses.length > 0 && addButton} />
      {addresses.length === 0 ? (
        <EmptyState title={t("buyer.deliveryPoints.none")} description={t("buyer.deliveryPoints.reuse")} action={addButton} />
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {addresses.map((address, index) => (
            <li key={address.id} className="grid">
              <WarehouseCard address={address} isDefault={index === 0} only={addresses.length === 1} onEdit={() => setEditing(address)} />
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <AddressDialog
          address={editing === "new" ? undefined : editing}
          others={addresses.filter((item) => editing === "new" || item.id !== editing.id).map((item) => item.label)}
          onSave={save}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  );
}
