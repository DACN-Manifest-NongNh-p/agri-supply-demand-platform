// SUP-05: one supply lot as its supplier sees it: photos, declared facts and origin, what is left of it, where it
// can be sold, and what happened to its quantity and its versions.
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, ChartColumn, ChevronDown, ExternalLink, EyeOff, Gavel, Megaphone, Pencil } from "lucide-react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/farmora/data-table";
import { DatePicker } from "@/components/farmora/date-picker";
import { ReasonDialog } from "@/components/farmora/dialogs";
import { DetailList, ListSkeleton, LoadError, Notice, SectionCard } from "@/components/farmora/display";
import { FormField } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { PhotoGallery } from "@/components/farmora/photo-gallery";
import { History } from "@/components/farmora/progress-steps";
import { RecordSheet } from "@/components/farmora/record-sheet";
import { StatusBadge, ToneBadge } from "@/components/farmora/status-badge";
import { IdentityBadge, OriginBadge } from "@/components/farmora/trust-labels";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { dayOf, formatCalendarDate, formatDateTime, isoDay } from "@/lib/format";
import { lotApi } from "@/lib/supply/api";
import { DELIVERY_LABEL, PACKAGING_LABEL, QUANTITY_EVENT_LABEL, SEASON_LABEL } from "@/lib/supply/labels";
import type { Lot, QuantityEvent } from "@/lib/supply/types";
import { useUnits } from "@/lib/units";
import { supplierApi, toProblem, useResource } from "@/lib/verification/api";
import { dataLabel, serverText, t } from "@/i18n";
import { LotDetailPage as DemoLotDetailPage } from "../LotsPages";
import { evidencePath, inKg, isHidden, produceName, STOCK_PARTS, stockOf } from "./lotFacts";
import { StockBar, Swatch } from "./parts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A lot is found by its code or its id; the codes of the trading demo still open on the demo page. */
export default function LotDetailRoute() {
  const { code = "" } = useParams();
  return UUID.test(code) ? <LotDetail key={code} id={code} /> : <ByCode key={code} code={code} />;
}

function ByCode({ code }: { code: string }) {
  const lots = useResource(() => lotApi.list(), []);
  if (!lots.data && !lots.error) {
    return (
      <main className="ph-main bf-page">
        <ListSkeleton />
      </main>
    );
  }
  const found = lots.data?.find((lot) => lot.lotCode === code);
  return found ? <LotDetail id={found.id} /> : <DemoLotDetailPage />;
}

function LotDetail({ id }: { id: string }) {
  const page = useResource(
    async () => {
      const [lot, events, versions, profile] = await Promise.all([lotApi.get(id), lotApi.quantityEvents(id), lotApi.versions(id), supplierApi.profile()]);
      return { lot, events, versions, profile };
    },
    [id],
  );
  const navigate = useNavigate();
  const units = useUnits();
  const [extending, setExtending] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  if (!page.data) {
    return (
      <main className="ph-main bf-page">
        {page.error ? <LoadError onRetry={() => void page.reload()} /> : <ListSkeleton />}
      </main>
    );
  }
  const { lot, events, versions, profile } = page.data;
  const name = produceName(lot);
  const live = ["PUBLISHED", "PARTIALLY_RESERVED", "FULLY_RESERVED", "IN_TRANSACTION"].includes(lot.status);
  const draft = lot.status === "DRAFT";
  const canExtend = live && (lot.editable.includes("AVAILABLE_UNTIL") || lot.editable.includes("EXTEND_ONLY"));
  const canCancel = (live || draft) && lot.reservedQuantity === 0 && lot.inTransactionQuantity === 0;
  const weight = (value: number) => units.text("weight", inKg(value, lot.quantityUnit));
  const total = inKg(lot.totalQuantity, lot.quantityUnit);
  const stock = stockOf(lot);
  const photos = lot.evidence.filter((item) => item.evidenceType === "PRODUCT_IMAGE");
  const files = lot.evidence.filter((item) => item.evidenceType !== "PRODUCT_IMAGE");

  const copy = async () => {
    try {
      const made = await lotApi.copy(lot.id);
      navigate(`/supplier/lots/${made.id}/edit`);
    } catch (error) {
      toast.error(toProblem(error).message);
    }
  };
  const cancel = async (reason: string) => {
    try {
      await lotApi.cancel(lot.id, reason);
      toast.success(t("supplier.lotDetail.cancelled"));
      await page.reload();
    } catch (error) {
      toast.error(toProblem(error).message);
    }
  };

  const actions = (
    <>
      {lot.editable.length > 0 && (
        <Button asChild variant="outline">
          <Link to={`/supplier/lots/${lot.id}/edit`}>
            <Pencil /> {t("supplier.lotDetail.editLot")}
          </Link>
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline">
            {t("supplier.lotDetail.otherActions")} <ChevronDown />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-44">
          {canExtend && <DropdownMenuItem onSelect={() => setExtending(true)}>{t("supplier.lotDetail.extend")}</DropdownMenuItem>}
          <DropdownMenuItem onSelect={() => void copy()}>{t("supplier.lotDetail.copy")}</DropdownMenuItem>
          {(live || draft) && (
            <DropdownMenuItem variant="destructive" disabled={!canCancel} onSelect={() => setCancelling(true)}>
              {t("supplier.common.cancelLot")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );

  const missing = t("supplier.lotDetail.notDeclared");
  const quality = lot.quality.filter((item) => item.value).map((item) => `${dataLabel(item.attribute)} ${item.value}${item.unit ? ` ${item.unit}` : ""}`);
  const harvest = lot.harvestDate ?? lot.expectedHarvestDate;
  const place = [lot.terms?.deliveryAddress, lot.terms?.deliveryWard, lot.terms?.deliveryProvince].filter(Boolean).join(", ");

  return (
    <main className="ph-main bf-page">
      <PageHeader
        title={name}
        badge={isHidden(lot) ? <ToneBadge tone="neutral" icon={EyeOff}>{t("supplier.lots.hidden")}</ToneBadge> : <StatusBadge group="lot" code={lot.status} />}
        description={[
          t("supplier.lotDetail.code", { code: lot.lotCode }),
          lot.grade ? t("supplier.lotDetail.gradeIs", { grade: dataLabel(lot.grade.name) }) : t("supplier.lotEditor.ungraded"),
          lot.availableUntil && t("supplier.lotDetail.offeredUntil", { date: formatCalendarDate(lot.availableUntil) }),
          lot.currentVersion > 0 && t("supplier.lotDetail.versionShort", { version: lot.currentVersion }),
        ]
          .filter(Boolean)
          .join(" \u00b7 ")}
        crumbs={[{ label: t("supplier.lots.title"), to: "/supplier/lots" }]}
        actions={actions}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="flex flex-col gap-5 lg:row-span-2">
          {isHidden(lot) && <Notice tone="warning" title={serverText(lot.hiddenReason) ?? t("supplier.lots.hidden")} />}
          {lot.status === "CANCELLED" && lot.cancelReason && <Notice tone="neutral" title={`${t("supplier.lotDetail.cancelReason")}: ${lot.cancelReason}`} />}
          <SectionCard title={t("supplier.lotDetail.facts")}>
            <div className="grid items-start gap-5 md:grid-cols-[14rem_minmax(0,1fr)]">
              <PhotoGallery lotCode={lot.lotCode} product={lot.productName} name={name} photos={photos} pathOf={(photo) => evidencePath(lot.id, photo.id)} />
              <DetailList
                columns={1}
                items={[
                  [t("common.askingPrice"), lot.terms?.askingPrice == null ? t("supplier.lots.negotiable") : units.text("price", lot.terms.askingPrice)],
                  [t("common.minimumOrder"), lot.minimumOrderQuantity ? weight(lot.minimumOrderQuantity) : missing],
                  [t("supplier.lotEditor.deliveryDays"), lot.availableFrom ? `${formatCalendarDate(lot.availableFrom)} \u2013 ${lot.availableUntil ? formatCalendarDate(lot.availableUntil) : missing}` : missing],
                  [t("common.packaging"), lot.packagingType ? [PACKAGING_LABEL[lot.packagingType], lot.packagingSpec].filter(Boolean).join(" \u00b7 ") : missing],
                  [t("supplier.lotDetail.attributes"), quality.length > 0 ? quality.join(" \u00b7 ") : missing],
                  [t("supplier.common.standards"), lot.standards.length > 0 ? lot.standards.map((item) => dataLabel(item.name)).join(" \u00b7 ") : missing],
                  [t("supplier.lotEditor.qualityDescription"), lot.description ?? missing],
                  [t("common.handoverPlace"), place || missing],
                  [t("common.delivery"), lot.terms?.deliveryMethod ? DELIVERY_LABEL[lot.terms.deliveryMethod] : missing],
                ]}
              />
            </div>
            {files.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {files.map((item) => (
                  <li key={item.id}>
                    <Button type="button" variant="outline" size="sm" onClick={() => void lotApi.openEvidence(lot.id, item.id)}>
                      <ExternalLink /> {item.fileName}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-5 border-t pt-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">{t("supplier.lotDetail.origin")}</h3>
                <OriginBadge checked={lot.origin.areaStatus === "VERIFIED"} />
              </div>
              <DetailList
                columns={1}
                items={[
                  [t("common.productionArea"), `${lot.origin.areaName} (${lot.origin.areaCode}) \u00b7 ${lot.origin.ward}, ${dataLabel(lot.origin.province)}`],
                  [t("supplier.verification.puc"), lot.origin.puc ?? missing],
                  [
                    t("common.productionPlan"),
                    <Link key="plan" to={`/supplier/plans/${lot.origin.planId}`} className="underline underline-offset-4">
                      {[lot.origin.planCode, `${SEASON_LABEL[lot.origin.season]} ${lot.origin.productionYear}`, harvest && t("supplier.lotDetail.harvestOn", { date: formatCalendarDate(harvest) })].filter(Boolean).join(" \u00b7 ")}
                    </Link>,
                  ],
                  [
                    t("supplier.lotDetail.supplier"),
                    <span key="supplier" className="inline-flex flex-wrap items-center justify-end gap-2">
                      {profile.legalName ?? missing}
                      {profile.review.status === "VERIFIED" && <IdentityBadge />}
                    </span>,
                  ],
                ]}
              />
            </div>
          </SectionCard>
        </div>

        <div className="flex flex-col gap-5 max-lg:order-first">
          <SectionCard title={t("supplier.lotDetail.stock")} tone="soft" action={<span className="tabular font-semibold">{t("supplier.lotDetail.totalIs", { total: units.text("weight", total) })}</span>}>
            <StockBar stock={stock} total={total} />
            <ul className="mt-3 flex flex-col gap-2">
              {STOCK_PARTS.map((part) => (
                <li key={part.key} className="flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <Swatch fill={part.fill} /> {part.label}
                  </span>
                  <span className="tabular font-semibold">{units.text("weight", stock[part.key])}</span>
                </li>
              ))}
            </ul>
          </SectionCard>
          {lot.offering && lot.availableQuantity > 0 && (
            <SectionCard title={t("supplier.lotDetail.sellThis")} tone="leaf" description={t("supplier.lotDetail.sellHint", { quantity: weight(lot.availableQuantity) })}>
              <div className="flex flex-col gap-2">
                <Button asChild>
                  <Link to={`/supplier/demands?product=${lot.productId}`}>
                    <Megaphone /> {t("supplier.lotDetail.toDemands")}
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to={`/supplier/auctions/new?lot=${lot.id}`}>
                    <Gavel /> {t("supplier.lotDetail.toAuction")} <ArrowRight className="ml-auto" />
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to={`/supplier/sell-orders?lot=${lot.id}`}>
                    <ChartColumn /> {t("supplier.lotDetail.toSession")} <ArrowRight className="ml-auto" />
                  </Link>
                </Button>
              </div>
            </SectionCard>
          )}
        </div>
      </div>

      <Tabs defaultValue="quantities" className="mt-6">
        <TabsList>
          <TabsTrigger value="quantities">{t("supplier.lotDetail.quantityLog", { count: events.length })}</TabsTrigger>
          <TabsTrigger value="versions">{t("supplier.lotDetail.versionsCount", { count: versions.length })}</TabsTrigger>
        </TabsList>
        <TabsContent value="quantities">
          <Quantities lot={lot} events={events} />
        </TabsContent>
        <TabsContent value="versions">
          {versions.length === 0 ? (
            <p className="text-muted-foreground">{t("supplier.lotDetail.noVersions")}</p>
          ) : (
            <SectionCard title={t("supplier.common.versions")}>
              <History
                items={versions.map((version) => ({
                  at: version.createdAt,
                  who: t("supplier.lotDetail.versionShort", { version: version.versionNumber }),
                  what: version.createdByName ? `\u00b7 ${version.createdByName}` : "",
                  note: version.changeReason ?? t("supplier.lotDetail.firstVersion"),
                }))}
              />
            </SectionCard>
          )}
        </TabsContent>
      </Tabs>

      {extending && <ExtendSheet lot={lot} onClose={() => setExtending(false)} onDone={() => void page.reload()} />}
      <ReasonDialog
        open={cancelling}
        onOpenChange={setCancelling}
        title={t("supplier.lotDetail.cancelTitle")}
        description={t("supplier.lotDetail.cancelEffect", { code: lot.lotCode })}
        confirmLabel={t("supplier.common.cancelLot")}
        danger
        reader={t("supplier.lotDetail.cancelReader")}
        onConfirm={(reason) => void cancel(reason)}
      />
    </main>
  );
}

/** The quantity log, newest first: how much the free part changed and what it was left at. */
function Quantities({ lot, events }: { lot: Lot; events: QuantityEvent[] }) {
  const units = useUnits();
  if (events.length === 0) return <p className="text-muted-foreground">{t("supplier.lotDetail.noMovements")}</p>;
  const weight = (value: number) => units.text("weight", inKg(value, lot.quantityUnit));
  const rows = events.map((event, index) => ({ ...event, change: event.availableAfter - (events[index + 1]?.availableAfter ?? 0) }));
  type Row = (typeof rows)[number];
  const movedTo = (event: Row) => (event.operation === "RESERVE" ? t("supplier.lots.reserved") : event.operation === "COMMIT" ? t("supplier.lots.committed") : null);
  const columns: Column<Row>[] = [
    { key: "at", header: t("supplier.lotDetail.time"), mobile: "title", cell: (event) => <span className="tabular">{formatDateTime(event.createdAt)}</span> },
    { key: "what", header: t("supplier.lotDetail.kind"), cell: (event) => <span className="font-medium">{QUANTITY_EVENT_LABEL[event.operation] ?? event.operation}</span> },
    {
      key: "change",
      header: t("supplier.lotDetail.change"),
      cell: (event) => {
        const to = movedTo(event);
        // Held goods that are confirmed leave the free part as it is: say how much moved.
        if (to && event.change === 0) return <span className="tabular">{`${weight(event.quantity)} ${t("supplier.lotDetail.movedTo", { part: to })}`}</span>;
        return (
          <span className="tabular">
            {event.change > 0 ? "+ " : event.change < 0 ? "\u2212 " : ""}
            {weight(Math.abs(event.change))}
            {to && ` (${t("supplier.lotDetail.movedTo", { part: to })})`}
          </span>
        );
      },
    },
    { key: "ref", header: t("supplier.lotDetail.reference"), cell: (event) => event.sourceRef ?? "—" },
    { key: "left", header: t("supplier.lotDetail.leftAfter"), cell: (event) => <span className="tabular font-medium">{weight(event.availableAfter)}</span> },
  ];
  return <DataTable caption={t("supplier.lotDetail.quantityLog", { count: events.length })} columns={columns} rows={rows} rowKey={(event) => String(event.id)} />;
}

/** A later supply deadline for a lot on sale. */
function ExtendSheet({ lot, onClose, onDone }: { lot: Lot; onClose: () => void; onDone: () => void }) {
  const [until, setUntil] = useState<Date>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const current = lot.availableUntil ? dayOf(lot.availableUntil) : new Date();
  const after = new Date(current.getFullYear(), current.getMonth(), current.getDate() + 1);

  const save = async () => {
    if (!until) return setError(t("verification.fillThisIn"));
    setBusy(true);
    try {
      await lotApi.extend(lot.id, isoDay(until));
      toast.success(t("supplier.lotDetail.extended"));
      onClose();
      onDone();
    } catch (failure) {
      const { message, fields } = toProblem(failure);
      setError(fields["basics.availableUntil"] ?? message);
      setBusy(false);
    }
  };

  return (
    <RecordSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("supplier.lotDetail.extendDeadline")}
      description={t("supplier.lotDetail.code", { code: lot.lotCode })}
      footer={
        <>
          <Button type="button" variant="outline" onClick={onClose}>
            {t("common.back")}
          </Button>
          <Button type="button" disabled={busy} onClick={() => void save()}>
            {t("supplier.lotDetail.extend")}
          </Button>
        </>
      }
    >
      <FormField label={t("supplier.lotDetail.newSupplyDeadline")} error={error} hint={lot.availableUntil ? t("supplier.lotDetail.currentDeadline", { date: formatCalendarDate(lot.availableUntil) }) : undefined}>
        {(control) => <DatePicker {...control} value={until} disabled={{ before: after > new Date() ? after : new Date() }} onChange={(value) => { setUntil(value); setError(undefined); }} />}
      </FormField>
    </RecordSheet>
  );
}
