// SUP-03: one production area — the coordinator's words, where it is and how big, the papers of its origin and the
// past checks. Saving and sending for the origin check are the two actions.
import { useState } from "react";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { DetailList, Notice } from "@/components/farmora/display";
import { ConfirmDialog } from "@/components/farmora/dialogs";
import { FormField } from "@/components/farmora/form";
import { History } from "@/components/farmora/progress-steps";
import { RecordSheet } from "@/components/farmora/record-sheet";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { InputGroup, InputGroupAddon, InputGroupInput, InputGroupText } from "@/components/ui/input-group";
import { AddressFields, PaperField, ReviewNote } from "@/components/verification/profileParts";
import { requestedDocuments } from "@/components/verification/papers";
import { formatDateTime, formatNumber } from "@/lib/format";
import { statusOf } from "@/lib/status";
import { supplierApi, toProblem } from "@/lib/verification/api";
import { addressLine, focusFirstError, refusedFile, type FieldMessages } from "@/lib/verification/forms";
import { canSubmit, DOCUMENT_LABEL, ownerCanEdit } from "@/lib/verification/labels";
import type { Area, AreaChange, OwnProfile, Status } from "@/lib/verification/types";
import { serverText, t } from "@/i18n";
import { areaDraft, hectaresOf, type AreaDraft, type Files } from "./identity";

type Props = {
  area?: Area;
  identityVerified: boolean;
  /** The profile a coordinator has not decided yet. */
  waiting?: OwnProfile;
  onChange: (area: Area) => void;
  /** Saved or sent: the list is loaded again. */
  onDone: () => void;
  onClose: () => void;
};

const PAPERS = ["LAND_USE_PROOF", "PUC_CERTIFICATE", "FIELD_PHOTO"];
/** A change to these on a checked area is checked again. */
const CHECKED: (keyof AreaDraft)[] = ["province", "ward", "detailAddress", "hectares", "puc"];

const toInput = ({ hectares, ...draft }: AreaDraft): AreaChange => ({ ...draft, totalAreaHa: hectaresOf(hectares) });

export function AreaSheet({ area, identityVerified, waiting, onChange, onDone, onClose }: Props) {
  // A new area that was created but whose papers failed is saved again, not created twice.
  const [created, setCreated] = useState<Area>();
  const current = area ?? created;
  const [draft, setDraft] = useState(() => areaDraft(area ?? null));
  const [files, setFiles] = useState<Files>({});
  const [errors, setErrors] = useState<FieldMessages>({});
  const [busy, setBusy] = useState(false);
  const [openedAt] = useState(() => Date.now());

  const status: Status = current?.review.status ?? "NOT_SUBMITTED";
  const locked = !ownerCanEdit(status) || (!!current && waiting?.areaId === current.id);
  const canSend = !locked && canSubmit(status) && identityVerified && !waiting;
  const saved = areaDraft(current ?? null);
  const recheck = status === "VERIFIED" && CHECKED.some((key) => draft[key] !== saved[key]);
  const documents = current?.documents ?? [];
  const shown = [...new Set([...PAPERS, ...(current ? requestedDocuments(current.review, current.decisions) : [])])].filter((type) => type !== "PUC_CERTIFICATE" || draft.puc.trim());
  const decisions = [...(current?.decisions ?? [])].sort((a, b) => a.decidedAt.localeCompare(b.decidedAt));

  const clear = (...keys: string[]) => setErrors((found) => Object.fromEntries(Object.entries(found).filter(([key]) => !keys.includes(key))));
  const set = (change: Partial<AreaDraft>, ...keys: string[]) => {
    setDraft((value) => ({ ...value, ...change }));
    clear(...keys);
  };
  const fail = (found: FieldMessages) => {
    setErrors(found);
    focusFirstError(document.querySelector<HTMLElement>('[data-slot="sheet-content"]'));
  };

  const upload = async (target: Area) => {
    let latest = target;
    for (const type of shown) {
      const file = files[type];
      if (!file) continue;
      latest = await supplierApi.uploadArea(target.id, file, type).catch((problem) => {
        throw refusedFile(problem, `documents.${type}`);
      });
      setFiles((value) => ({ ...value, [type]: null }));
      onChange(latest);
    }
    return latest;
  };

  const save = async (send: boolean) => {
    const found: FieldMessages = {
      ...(!draft.areaName.trim() && { areaName: t("verification.fillThisIn") }),
      ...(!draft.province && { province: t("verification.fillThisIn") }),
      ...(!draft.ward.trim() && { ward: t("verification.fillThisIn") }),
      ...(hectaresOf(draft.hectares) === null && { totalAreaHa: t("supplier.verification.hectaresFormat") }),
    };
    if (Object.keys(found).length > 0) return fail(found);
    setErrors({});
    setBusy(true);
    try {
      let target = current;
      if (!target) {
        target = await supplierApi.createArea(toInput(draft));
        setCreated(target);
        onChange(target);
        target = await upload(target);
      } else {
        const changed = JSON.stringify(toInput(draft)) !== JSON.stringify(toInput(saved));
        // Papers first: a change to a checked area goes to review together with them.
        target = await upload(target);
        if (changed) target = await supplierApi.saveArea(target.id, toInput(draft));
      }
      if (send) await supplierApi.submitArea(target.id);
      if (recheck) toast.success(t("supplier.areas.saved"), { description: t("supplier.areaEditor.savingSendsAreaReVerification") });
      else toast.success(send ? t("verification.profileSent") : t("supplier.areas.saved"));
      onDone();
    } catch (error) {
      const { message, fields } = toProblem(error);
      if (Object.keys(fields).length > 0) fail(fields);
      else toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const saveButton = (
    <Button type="button" variant={canSend ? "outline" : "default"} disabled={busy} onClick={recheck ? undefined : () => void save(false)}>
      {t("common.save")}
    </Button>
  );

  return (
    <RecordSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={current?.areaName ?? t("supplier.areas.add")}
      description={current?.areaCode ?? t("supplier.areaEditor.newArea")}
      badge={current && <StatusBadge group="production_area" code={status} />}
      footer={
        locked ? undefined : (
          <>
            {recheck ? (
              <ConfirmDialog
                trigger={saveButton}
                title={t("supplier.areas.recheckTitle")}
                description={t("supplier.areaEditor.savingSendsAreaReVerification")}
                confirmLabel={t("supplier.areas.recheckConfirm")}
                onConfirm={() => void save(false)}
              />
            ) : (
              saveButton
            )}
            {canSend && (
              <Button type="button" disabled={busy || !!current?.review.resubmitAvailableAt && Date.parse(current.review.resubmitAvailableAt) > openedAt} onClick={() => void save(true)}>
                {t("supplier.areas.sendForCheck")}
              </Button>
            )}
          </>
        )
      }
    >
      {current && <ReviewNote review={current.review} />}
      {waiting && (!current || waiting.areaId !== current.id) && <Notice title={t("supplier.areaEditor.profileWaits", { name: waiting.name, version: waiting.version })} />}
      {!identityVerified && canSubmit(status) && (
        <Notice title={t("supplier.areaEditor.submitIdentityFirstAreaSentAfter")}>
          <Link to="/supplier/verification" className="text-primary underline underline-offset-4">
            {t("supplier.common.yourIdentity")}
          </Link>
        </Notice>
      )}
      {current?.inspection.requested && <Notice title={t("supplier.areaEditor.fieldInspection", { status: current.inspection.result ? t("supplier.areaEditor.doneResult", { result: current.inspection.result }) : t("supplier.areaEditor.scheduled") })} />}

      <section className="flex flex-col gap-4">
        <h3 className="font-semibold">{t("supplier.areas.info")}</h3>
        {locked && current ? (
          <DetailList
            items={[
              [t("supplier.common.areaName"), current.areaName],
              [t("common.address"), addressLine(current.detailAddress, current.ward, current.province)],
              [t("supplier.verification.hectares"), `${formatNumber(Number(current.totalAreaHa))} ha`],
              [t("supplier.verification.puc"), current.puc || t("supplier.areas.noPuc")],
            ]}
          />
        ) : (
          <>
            <FormField label={t("supplier.common.areaName")} error={errors.areaName}>
              {(control) => <Input {...control} maxLength={255} value={draft.areaName} onChange={(event) => set({ areaName: event.target.value }, "areaName")} />}
            </FormField>
            <AddressFields
              value={{ province: draft.province, ward: draft.ward, detail: draft.detailAddress }}
              errors={{ province: errors.province, ward: errors.ward, detail: errors.detailAddress ?? errors.latitude }}
              optionalDetail
              onChange={({ detail, ...change }) =>
                // Typed by hand, the address no longer matches the point on the map.
                set({ ...change, ...(detail !== undefined && { detailAddress: detail }), locationSource: "MANUAL", placeRef: null, latitude: null, longitude: null }, ...Object.keys(change), "detailAddress", "latitude")
              }
              onPick={(place, { province, ward, detail }) =>
                set({ province, ward, detailAddress: detail, locationSource: place.latitude !== null && place.longitude !== null ? "SUGGESTION" : "MANUAL", placeRef: place.placeRef, latitude: place.latitude, longitude: place.longitude }, "province", "ward", "detailAddress", "latitude")
              }
            />
            <FormField label={t("supplier.areas.hectares")} error={errors.totalAreaHa}>
              {(control) => (
                <InputGroup>
                  <InputGroupInput {...control} inputMode="decimal" className="tabular" value={draft.hectares} onChange={(event) => set({ hectares: event.target.value }, "totalAreaHa")} />
                  <InputGroupAddon align="inline-end">
                    <InputGroupText>ha</InputGroupText>
                  </InputGroupAddon>
                </InputGroup>
              )}
            </FormField>
            <FormField label={t("supplier.verification.puc")} optional error={errors.puc}>
              {(control) => <Input {...control} maxLength={50} value={draft.puc} onChange={(event) => set({ puc: event.target.value }, "puc", "documents.PUC_CERTIFICATE")} />}
            </FormField>
          </>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h3 className="font-semibold">{t("supplier.areas.papers")}</h3>
        {locked ? (
          documents.length === 0 ? (
            <p className="text-muted-foreground">{t("supplier.areas.noPapers")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {documents.map((doc) => (
                <li key={doc.id} className="flex items-center justify-between gap-3 rounded-lg border bg-card p-3">
                  <span className="min-w-0">
                    <span className="block font-medium">{DOCUMENT_LABEL[doc.documentType] ?? doc.documentType}</span>
                    <span className="block truncate text-sm text-muted-foreground">{doc.fileName ?? t("verification.typedIn")}</span>
                  </span>
                  {doc.fileName && current && (
                    <Button type="button" variant="ghost" size="icon" aria-label={`${t("common.view")}: ${doc.fileName}`} title={t("common.view")} onClick={() => void supplierApi.openArea(current.id, doc.id).catch((problem) => toast.error(toProblem(problem).message))}>
                      <ExternalLink />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )
        ) : (
          shown.map((type) => (
            <PaperField
              key={type}
              type={type}
              label={type === "LAND_USE_PROOF" ? t("supplier.areas.landPaper") : type === "FIELD_PHOTO" ? t("supplier.areas.fieldPhoto") : undefined}
              optional
              documents={documents}
              file={files[type]}
              onFile={(file) => {
                setFiles((value) => ({ ...value, [type]: file }));
                clear(`documents.${type}`);
              }}
              onOpen={(docId) => supplierApi.openArea(current!.id, docId)}
              onProblem={toast.error}
              error={errors[`documents.${type}`]}
            />
          ))
        )}
      </section>

      {decisions.length > 0 && (
        <section className="flex flex-col gap-4">
          <h3 className="font-semibold">{t("supplier.areas.history")}</h3>
          <History
            items={decisions.map((item) => ({
              at: item.decidedAt,
              who: item.coordinatorName ?? t("common.coordinator"),
              what: statusOf("production_area", item.result).label,
              note: item.note ? serverText(item.note) : undefined,
            }))}
          />
        </section>
      )}
      {current?.review.submittedAt && (status === "PENDING_VERIFICATION" || status === "UNDER_REVIEW") && (
        <p className="text-sm text-muted-foreground">{t("common.submittedSubmittedAt", { submittedAt: formatDateTime(current.review.submittedAt) })}</p>
      )}
    </RecordSheet>
  );
}
