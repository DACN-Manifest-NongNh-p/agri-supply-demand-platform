// One request under review: everything the party sent on the left, the decision on the right.
// Only the coordinator who took the request can check documents and decide.
import { useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import { useNow } from "@/components/orders/useNow";
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ExternalLink, RotateCcw, X } from "lucide-react";
import { Facts, Field, PageHead, Pill } from "../../Buyer/ui/parts";
import { DocumentChecklist, FormSection, LoadFailed, Loading, ServerProblem, StatusPill, Timeline } from "@/components/verification/VerificationKit";
import { coordinatorApi, useAction, useResource } from "@/lib/verification/api";
import {
  AREA_DOCUMENTS,
  BUSINESS_TYPE_LABEL,
  BUYER_DOCUMENTS,
  DOCUMENT_LABEL,
  formatDay,
  formatWait,
  formatWhen,
  FREQUENCY_LABEL,
  isOpen,
  METHOD_LABEL,
  OWNERSHIP_LABEL,
  REP_TYPE_LABEL,
  SEASON_LABEL,
  SUBJECT_LABEL,
  SUPPLIER_DOCUMENTS,
  SUPPLIER_TYPE_LABEL,
} from "@/lib/verification/labels";
import type { BusinessType, Doc, DocumentStatus, Frequency, RepType, SubjectDetail, SubjectPath, SupplierType } from "@/lib/verification/types";
import { getKeycloakSubject } from "@/lib/keycloak";
import { refreshOpenQueue } from "./openQueue";
import { groupOf } from "./queueGroups";
import { dataLabel, t } from "@/i18n";

type Reviewed = NonNullable<SubjectDetail["supplier"] | SubjectDetail["area"] | SubjectDetail["buyer"]>;

/** The request under review. An area's detail also carries its supplier's identity, for context only. */
const subjectOf = (detail: SubjectDetail): Reviewed =>
  (detail.subjectType === "PRODUCTION_AREA" ? detail.area : detail.subjectType === "BUYER" ? detail.buyer : detail.supplier) as Reviewed;
const titleOf = (detail: SubjectDetail) =>
  detail.subjectType === "PRODUCTION_AREA"
    ? detail.area
      ? `${detail.area.areaName} · ${detail.area.areaCode}`
      : t("common.productionArea")
    : detail.subjectType === "BUYER"
      ? detail.buyer?.businessName || t("common.buyer")
      : detail.supplier?.legalName || t("common.supplier");

export function VerificationReviewPage() {
  const { kind = "suppliers", id = "" } = useParams<{ kind: SubjectPath; id: string }>();
  const now = useNow(60_000);
  const resource = useResource(() => coordinatorApi.detail(kind, id), [kind, id]);
  const action = useAction();
  const apply = async (name: string, call: () => Promise<SubjectDetail>) => {
    const next = await action.run(name, call);
    if (next) {
      resource.replace(next);
      void refreshOpenQueue();
    }
    return next;
  };

  const group = kind === "areas" ? "areas" : "profiles";
  if (resource.error && !resource.data) {
    return (
      <main className="ph-main bf-page">
        <BackLink group={group} />
        <LoadFailed problem={resource.error} onRetry={resource.reload} />
      </main>
    );
  }
  if (!resource.data) {
    return (
      <main className="ph-main bf-page">
        <BackLink group={group} />
        <Loading />
      </main>
    );
  }

  const detail = resource.data;
  const subject = subjectOf(detail);
  const review = subject.review;
  const me = getKeycloakSubject();
  const mine = review.status === "UNDER_REVIEW" && review.assignedCoordinatorId === me;
  const takenByOther = review.status === "UNDER_REVIEW" && !mine;
  const waiting = review.submittedAt ? Math.floor((now - Date.parse(review.submittedAt)) / 3_600_000) : 0;
  const problems = Object.entries(detail.autoCheckProblems ?? {});

  return (
    <main className="ph-main bf-page vf-page">
      <BackLink group={groupOf(detail.subjectType)} />
      <PageHead
        eyebrow={SUBJECT_LABEL[detail.subjectType]}
        title={titleOf(detail)}
        summary={
          <span className="vf-review-head">
            <span className="vf-meta">
              {review.reviewRound > 0 && <span>{t("coordinator.review.roundReviewRound", { reviewRound: review.reviewRound })}</span>}
              {review.submittedAt && <span>{t("common.submittedSubmittedAt", { submittedAt: formatWhen(review.submittedAt) })}</span>}
              {isOpen(review.status) && <span>{t("coordinator.review.waiting", { waiting: formatWait(waiting) })}</span>}
              {review.assignedCoordinatorName && <span>{t("coordinator.review.reviewerAssignedCoordinatorName", { assignedCoordinatorName: mine ? t("coordinator.review.you") : review.assignedCoordinatorName })}</span>}
            </span>
          </span>
        }
        actions={
          <>
            <StatusPill status={review.status} />
            {review.status === "PENDING_VERIFICATION" && (
              <button type="button" className="ph-btn ph-btn--primary" disabled={!!action.busy} onClick={() => void apply("claim", () => coordinatorApi.claim(kind, id))}>
                {t("coordinator.review.startReview")}
              </button>
            )}
            {mine && (
              <button type="button" className="ph-btn" disabled={!!action.busy} onClick={() => void apply("release", () => coordinatorApi.release(kind, id))}>
                {t("coordinator.review.returnToQueue")}
              </button>
            )}
          </>
        }
      />
      {!mine && <ServerProblem problem={action.problem} />}

      <div className="bf-columns">
        <div className="bf-col-main vf-page">
          {problems.length > 0 && (
            <section className="ph-card vf-section">
              <h2 className="bf-h2">
                <AlertTriangle size={16} aria-hidden="true" /> {t("coordinator.review.automaticChecks")}
              </h2>
              <ul className="vf-auto">
                {problems.map(([field, message]) => (
                  <li key={field}>
                    <strong>{DOCUMENT_LABEL[field.replace("documents.", "")] ?? field}</strong>: {message}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {detail.owner && detail.subjectType !== "PRODUCTION_AREA" && (
            <FormSection title={t("common.account")}>
              <Facts
                items={[
                  [t("coordinator.common.name"), detail.owner.name ?? detail.owner.username],
                  [t("common.email"), detail.owner.email],
                  [t("common.phone"), detail.owner.phone],
                ]}
              />
            </FormSection>
          )}

          {detail.subjectType === "PRODUCTION_AREA" && detail.supplier && <AreaSupplier detail={detail} />}
          {detail.subjectType === "SUPPLIER_IDENTITY" && detail.supplier && <SupplierFacts detail={detail} />}
          {detail.area && <AreaFacts detail={detail} />}
          {detail.buyer && <BuyerFacts detail={detail} />}

          <FormSection title={t("common.documents")}>
            <DocumentChecklist
              required={subject.requiredDocumentTypes}
              types={detail.subjectType === "PRODUCTION_AREA" ? AREA_DOCUMENTS : detail.subjectType === "BUYER" ? BUYER_DOCUMENTS : SUPPLIER_DOCUMENTS}
              documents={subject.documents}
              editable={false}
              onOpen={(doc) => void action.run("open", () => coordinatorApi.openDocument(kind, id, doc.id))}
              rowActions={mine ? (doc) => <DocReview doc={doc} busy={!!action.busy} onReview={(status, note) => apply("doc", () => coordinatorApi.reviewDocument(kind, id, doc.id, status, note))} /> : undefined}
            />
          </FormSection>
        </div>

        <aside className="bf-col-side">
          <section className="ph-card bf-sticky vf-side">
            {mine ? (
              detail.buyer ? (
                <BuyerStagePanel detail={detail} action={action} apply={apply} id={id} />
              ) : (
                <DecisionPanel detail={detail} action={action} apply={apply} kind={kind} id={id} />
              )
            ) : review.status === "PENDING_VERIFICATION" ? (
              <>
                <h2>{t("common.decision")}</h2>
                <p className="ph-muted">{t("coordinator.review.startReviewCheckDocumentsDecide")}</p>
              </>
            ) : takenByOther ? (
              <>
                <h2>{t("common.decision")}</h2>
                <p className="ph-muted">{t("coordinator.review.isReviewingThis", { assignedCoordinatorName: review.assignedCoordinatorName ?? t("coordinator.review.anotherCoordinator") })}</p>
              </>
            ) : review.status === "VERIFIED" ? (
              <ReverifyPanel action={action} onSend={(reason) => apply("reverify", () => coordinatorApi.reverify(kind, id, reason))} />
            ) : (
              <>
                <h2>{t("common.decision")}</h2>
                <p className="ph-muted">{review.status === "NEEDS_ADDITIONAL_INFORMATION" ? t("coordinator.review.waitingForTheParty") : review.status === "REJECTED" ? t("coordinator.review.rejected") : t("coordinator.review.notSubmittedYet")}</p>
                {review.note && <p className="bf-callout bf-callout--warn">{review.note}</p>}
              </>
            )}
            {detail.area && mine && <InspectionPanel detail={detail} action={action} apply={apply} id={id} />}
            <Timeline decisions={subject.decisions} history={subject.history} viewer="coordinator" />
          </section>
        </aside>
      </div>
    </main>
  );
}

function BackLink({ group }: { group: "profiles" | "areas" }) {
  return (
    <Link to={`/coordinator/verification/${group}`} className="ph-back">
      <ArrowLeft size={16} /> {group === "areas" ? t("common.productionAreas") : t("coordinator.common.profiles")}
    </Link>
  );
}

/** Who declared the area: the identity is verified on its own page, and must be verified before the area. */
function AreaSupplier({ detail }: { detail: SubjectDetail }) {
  const s = detail.supplier!;
  const verified = s.review.status === "VERIFIED";
  return (
    <FormSection
      title={t("common.supplier")}
      aside={
        <Link to={`/coordinator/verification/suppliers/${encodeURIComponent(s.userId)}`} className="ph-link-btn">
          {t("coordinator.review.identityReview")} <ArrowRight size={13} aria-hidden="true" />
        </Link>
      }
    >
      <Facts
        items={[
          [t("coordinator.common.name"), s.legalName ?? detail.owner?.name],
          [t("common.type"), s.supplierType ? SUPPLIER_TYPE_LABEL[s.supplierType as SupplierType] : undefined],
          [t("common.identity"), <StatusPill key="status" status={s.review.status} />],
          [t("common.contact"), [detail.owner?.phone ?? s.contactPhone, detail.owner?.email ?? s.contactEmail].filter(Boolean).join(" · ")],
        ]}
      />
      {!verified && <p className="bf-callout bf-callout--warn">{t("coordinator.review.identityNotVerifiedYetAreaVerified")}</p>}
    </FormSection>
  );
}

// ── What the party sent ─────────────────────────────────────────────────────

function SupplierFacts({ detail }: { detail: SubjectDetail }) {
  const s = detail.supplier!;
  return (
    <FormSection title={t("common.identity")}>
      <Facts
        items={[
          [t("common.type"), s.supplierType ? SUPPLIER_TYPE_LABEL[s.supplierType as SupplierType] : undefined],
          [t("common.legalName"), s.legalName],
          [t("common.citizenId"), s.identityDocNo],
          [t("common.taxCode"), s.taxCode],
          [t("common.registrationNumber"), s.businessRegNo],
          [t("common.representative"), s.representative],
          [t("common.address"), s.address],
          [t("common.contact"), [s.contactName, s.contactPhone, s.contactEmail].filter(Boolean).join(" · ")],
        ]}
      />
    </FormSection>
  );
}

function AreaFacts({ detail }: { detail: SubjectDetail }) {
  const a = detail.area!;
  const pinned = a.latitude !== null && a.longitude !== null;
  return (
    <>
      <FormSection title={t("coordinator.review.locationAndLand")}>
        <Facts
          items={[
            [t("common.address"), [a.detailAddress, a.ward, a.province].filter(Boolean).join(", ")],
            [
              t("common.location"),
              <>
                {a.locationSource === "SUGGESTION" ? <Pill tone="good">{t("coordinator.review.mapSuggestion")}</Pill> : <Pill tone="warn">{t("coordinator.review.typedByHand")}</Pill>}{" "}
                {pinned && (
                  <a href={`https://www.openstreetmap.org/?mlat=${a.latitude}&mlon=${a.longitude}#map=16/${a.latitude}/${a.longitude}`} target="_blank" rel="noreferrer">
                    {Number(a.latitude).toFixed(5)}, {Number(a.longitude).toFixed(5)} <ExternalLink size={12} />
                  </a>
                )}
                {a.locationConfirmed && t("coordinator.review.confirmed")}
              </>,
            ],
            [t("common.totalArea"), `${Number(a.totalAreaHa)} ha`],
            [t("common.landUseRight"), OWNERSHIP_LABEL[a.ownershipType]],
            ["PUC", a.puc ? `${a.puc}${a.pucVerified ? t("coordinator.review.checked") : ""}` : undefined],
          ]}
        />
      </FormSection>
      <FormSection title={t("coordinator.review.crops", { crops: a.crops.length })}>
        <table className="vf-table">
          <thead>
            <tr>
              <th>{t("common.crop")}</th>
              <th>{t("common.area")}</th>
              <th>{t("common.method")}</th>
              <th>{t("common.season")}</th>
              <th>{t("coordinator.review.plantingHarvest")}</th>
            </tr>
          </thead>
          <tbody>
            {a.crops.map((crop) => (
              <tr key={crop.cropNo}>
                <td>
                  {crop.productName} · {dataLabel(crop.varietyName)}
                </td>
                <td>{t("common.cultivationAreaHaHa", { cultivationAreaHa: Number(crop.cultivationAreaHa) })}</td>
                <td>{crop.cultivationMethod ? METHOD_LABEL[crop.cultivationMethod] : "—"}</td>
                <td>{crop.season ? SEASON_LABEL[crop.season] : "—"}</td>
                <td>{crop.plantingDate || crop.harvestDate ? `${formatDay(crop.plantingDate) || "—"} → ${formatDay(crop.harvestDate) || "—"}` : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </FormSection>
    </>
  );
}

function BuyerFacts({ detail }: { detail: SubjectDetail }) {
  const b = detail.buyer!;
  const stage = b.review.status === "UNDER_REVIEW" ? b.currentStage : null;
  const mark = (on: boolean) => (on ? <Pill tone="info">{t("coordinator.review.checkingNow")}</Pill> : undefined);
  return (
    <>
      <FormSection title={t("common.business")} aside={mark(stage === "BUSINESS")}>
        <Facts
          items={[
            [t("coordinator.common.name"), b.businessName],
            [t("common.type"), b.businessType ? BUSINESS_TYPE_LABEL[b.businessType as BusinessType] : undefined],
            [t("common.registrationNumber"), b.businessRegNo],
            [t("common.taxCode"), b.taxCode],
            [t("common.industry"), b.industry],
            [t("common.contact"), [b.businessEmail, b.businessPhone].filter(Boolean).join(" · ")],
            [t("common.website"), b.website],
            [t("common.address"), [b.streetAddress, b.ward, b.province, b.country].filter(Boolean).join(", ")],
          ]}
        />
      </FormSection>
      <FormSection title={t("common.representative")} aside={mark(stage === "REPRESENTATIVE")}>
        <Facts
          items={[
            [t("common.type"), b.repType ? REP_TYPE_LABEL[b.repType as RepType] : undefined],
            [t("coordinator.common.name"), [b.repName, b.repPosition].filter(Boolean).join(", ")],
            [t("common.contact"), [b.repEmail, b.repPhone].filter(Boolean).join(" · ")],
            [t("coordinator.review.authorisationUntil"), formatDay(b.authorizationExpiryDate)],
          ]}
        />
      </FormSection>
      {(b.expectedPurchaseVolume || b.procurementFrequency || b.preferredProvinces.length > 0) && (
        <FormSection title={t("common.procurement")}>
          <Facts
            items={[
              [t("coordinator.common.volume"), b.expectedPurchaseVolume],
              [t("coordinator.review.frequency"), b.procurementFrequency ? FREQUENCY_LABEL[b.procurementFrequency as Frequency] : undefined],
              [t("coordinator.review.regions"), b.preferredProvinces.join(", ")],
            ]}
          />
        </FormSection>
      )}
    </>
  );
}

// ── Checks and decisions ────────────────────────────────────────────────────

type Action = ReturnType<typeof useAction>;
type Apply = (name: string, call: () => Promise<SubjectDetail>) => Promise<SubjectDetail | undefined>;

function DocReview({ doc, busy, onReview }: { doc: Doc; busy: boolean; onReview: (status: DocumentStatus, note?: string) => Promise<unknown> }) {
  const [asking, setAsking] = useState<DocumentStatus | null>(null);
  const [note, setNote] = useState("");
  if (asking) {
    return (
      <span className="vf-doc-review vf-doc-review--note">
        <input value={note} autoFocus placeholder={asking === "REJECTED" ? t("coordinator.review.whyItIsRejected") : t("coordinator.review.whatToReplace")} onChange={(event) => setNote(event.target.value)} />
        <button
          type="button"
          className="ph-btn ph-btn--primary"
          disabled={busy || !note.trim()}
          onClick={() =>
            void onReview(asking, note.trim()).then(() => {
              setAsking(null);
              setNote("");
            })
          }
        >
          {t("common.save")}
        </button>
        <button type="button" className="ph-btn" onClick={() => setAsking(null)}>
          {t("common.cancel")}
        </button>
      </span>
    );
  }
  return (
    <span className="vf-doc-review">
      <button type="button" className="ph-btn ph-btn--icon" aria-label={t("common.accept")} title={t("common.accept")} aria-pressed={doc.status === "ACCEPTED"} disabled={busy || doc.status === "ACCEPTED"} onClick={() => void onReview("ACCEPTED")}>
        <Check size={15} />
      </button>
      <button type="button" className="ph-btn ph-btn--icon" aria-label={t("coordinator.review.askToReplace")} title={t("coordinator.review.askToReplace")} disabled={busy} onClick={() => setAsking("NEEDS_REPLACEMENT")}>
        <RotateCcw size={15} />
      </button>
      <button type="button" className="ph-btn ph-btn--icon" aria-label={t("common.reject")} title={t("common.reject")} disabled={busy} onClick={() => setAsking("REJECTED")}>
        <X size={15} />
      </button>
    </span>
  );
}

type Choice = "VERIFIED" | "NEEDS_ADDITIONAL_INFORMATION" | "REJECTED";

function ChoiceButtons({ value, onChange, labels }: { value: Choice | null; onChange: (value: Choice) => void; labels: Record<Choice, string> }) {
  const tone: Record<Choice, string> = { VERIFIED: "is-good", NEEDS_ADDITIONAL_INFORMATION: "is-warn", REJECTED: "is-bad" };
  return (
    <div className="vf-decisions" role="group" aria-label={t("common.decision")}>
      {(Object.keys(labels) as Choice[]).map((choice) => (
        <button key={choice} type="button" className={tone[choice]} aria-pressed={value === choice} onClick={() => onChange(choice)}>
          {labels[choice]}
        </button>
      ))}
    </div>
  );
}

function RequestedDocs({ types, value, onChange, error }: { types: string[]; value: string[]; onChange: (next: string[]) => void; error?: string }) {
  return (
    <Field group label={t("coordinator.review.documentsToProvide")} error={error}>
      <div className="bf-checks">
        {types.map((type) => (
          <label key={type}>
            <input type="checkbox" checked={value.includes(type)} onChange={() => onChange(value.includes(type) ? value.filter((item) => item !== type) : [...value, type])} />
            {DOCUMENT_LABEL[type] ?? type}
          </label>
        ))}
      </div>
    </Field>
  );
}

/** Supplier identity or production area: one decision for the round. */
function DecisionPanel({ detail, action, apply, kind, id }: { detail: SubjectDetail; action: Action; apply: Apply; kind: SubjectPath; id: string }) {
  const area = detail.area;
  const [choice, setChoice] = useState<Choice | null>(null);
  const [note, setNote] = useState("");
  const [docs, setDocs] = useState<string[]>([]);
  const [puc, setPuc] = useState(false);
  const [location, setLocation] = useState(false);
  const errors = action.problem?.fields ?? {};
  const pending = subjectOf(detail).documents.filter((doc) => doc.status === "PENDING").length;
  const identityPending = !!area && detail.supplier?.review.status !== "VERIFIED";
  const blocked = choice === "VERIFIED" && !!area && (identityPending || (!!area.puc && !puc) || (area.locationSource === "MANUAL" && !location) || (area.inspection.requested && !area.inspection.result));

  return (
    <>
      <h2>{t("common.decision")}</h2>
      <ChoiceButtons value={choice} onChange={setChoice} labels={{ VERIFIED: t("common.verify"), NEEDS_ADDITIONAL_INFORMATION: t("coordinator.review.askForMore"), REJECTED: t("common.reject") }} />
      {choice === "VERIFIED" && area && (area.puc || area.locationSource === "MANUAL") && (
        <div className="bf-checks">
          {area.puc && (
            <label>
              <input type="checkbox" checked={puc} onChange={(event) => setPuc(event.target.checked)} /> {t("coordinator.review.pucFoundRegistry", { puc: area.puc })}
            </label>
          )}
          {area.locationSource === "MANUAL" && (
            <label>
              <input type="checkbox" checked={location} onChange={(event) => setLocation(event.target.checked)} /> {t("coordinator.review.locationConfirmed")}
            </label>
          )}
          {(errors.pucConfirmed || errors.locationConfirmed) && <small className="bf-error">{errors.pucConfirmed || errors.locationConfirmed}</small>}
        </div>
      )}
      {choice === "NEEDS_ADDITIONAL_INFORMATION" && <RequestedDocs types={area ? AREA_DOCUMENTS : SUPPLIER_DOCUMENTS} value={docs} onChange={setDocs} error={errors.requestedDocumentTypes} />}
      {choice && (
        <Field label={choice === "VERIFIED" ? t("coordinator.review.noteOptional") : t("coordinator.review.noteToTheParty")} error={errors.note}>
          <textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      )}
      {choice === "VERIFIED" && pending > 0 && <p className="ph-muted">{t("coordinator.review.documentsNotCheckedYet", { pending, pluralSuffix: pending > 1 ? "s" : "" })}</p>}
      {area?.inspection.requested && !area.inspection.result && choice && choice !== "NEEDS_ADDITIONAL_INFORMATION" && <p className="bf-error">{t("coordinator.review.recordFieldInspectionFirst")}</p>}
      {choice === "VERIFIED" && identityPending && <p className="bf-error">{t("coordinator.review.verifySuppliersIdentityFirst")}</p>}
      <ServerProblem problem={action.problem} />
      <button
        type="button"
        className={choice === "REJECTED" ? "ph-btn ph-btn--warn" : "ph-btn ph-btn--primary"}
        disabled={!choice || !!action.busy || blocked || (choice !== "VERIFIED" && !note.trim()) || (choice === "NEEDS_ADDITIONAL_INFORMATION" && docs.length === 0)}
        onClick={() =>
          choice &&
          void apply("decide", () =>
            coordinatorApi.decide(kind, id, {
              decision: choice,
              note: note.trim() || undefined,
              requestedDocumentTypes: choice === "NEEDS_ADDITIONAL_INFORMATION" ? docs : undefined,
              pucConfirmed: area ? puc : undefined,
              locationConfirmed: area ? location : undefined,
            }),
          )
        }
      >
        {action.busy === "decide" ? t("common.saving") : choice === "VERIFIED" ? t("common.verify") : choice === "REJECTED" ? t("common.reject") : choice ? t("common.sendRequest") : t("coordinator.review.chooseADecision")}
      </button>
    </>
  );
}

/** Buyer: the business check first, then the representative check. */
function BuyerStagePanel({ detail, action, apply, id }: { detail: SubjectDetail; action: Action; apply: Apply; id: string }) {
  const buyer = detail.buyer!;
  const stage = buyer.currentStage ?? "BUSINESS";
  const [choice, setChoice] = useState<Choice | null>(null);
  const [note, setNote] = useState("");
  const [docs, setDocs] = useState<string[]>([]);
  const [expiry, setExpiry] = useState(buyer.authorizationExpiryDate ?? "");
  // A new stage starts with an empty decision (adjusted while rendering, not in an effect).
  const [decisionStage, setDecisionStage] = useState(stage);
  if (decisionStage !== stage) {
    setDecisionStage(stage);
    setChoice(null);
    setNote("");
    setDocs([]);
  }
  const errors = action.problem?.fields ?? {};
  const authorised = stage === "REPRESENTATIVE" && buyer.repType === "AUTHORIZED_REPRESENTATIVE";
  const result = choice === "VERIFIED" ? "PASSED" : choice;

  return (
    <>
      <h2>{stage === "BUSINESS" ? t("coordinator.review.part1BusinessCheck") : t("coordinator.review.part2RepresentativeCheck")}</h2>
      <ChoiceButtons value={choice} onChange={setChoice} labels={{ VERIFIED: t("coordinator.review.pass"), NEEDS_ADDITIONAL_INFORMATION: t("coordinator.review.askForMore"), REJECTED: t("common.reject") }} />
      {choice === "NEEDS_ADDITIONAL_INFORMATION" && <RequestedDocs types={BUYER_DOCUMENTS} value={docs} onChange={setDocs} error={errors.requestedDocumentTypes} />}
      {authorised && choice === "VERIFIED" && (
        <Field label={t("coordinator.review.authorisationValidUntil")} error={errors.authorizationExpiryDate}>
          <input type="date" value={expiry} onChange={(event) => setExpiry(event.target.value)} />
        </Field>
      )}
      {choice && (
        <Field label={choice === "VERIFIED" ? t("coordinator.review.noteOptional") : t("coordinator.review.noteToTheBuyer")} error={errors.note}>
          <textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      )}
      <ServerProblem problem={action.problem} />
      <button
        type="button"
        className={choice === "REJECTED" ? "ph-btn ph-btn--warn" : "ph-btn ph-btn--primary"}
        disabled={!result || !!action.busy || (choice !== "VERIFIED" && !note.trim()) || (choice === "NEEDS_ADDITIONAL_INFORMATION" && docs.length === 0)}
        onClick={() =>
          result &&
          void apply("stage", () =>
            coordinatorApi.decideStage(id, {
              stage,
              result,
              note: note.trim() || undefined,
              requestedDocumentTypes: choice === "NEEDS_ADDITIONAL_INFORMATION" ? docs : undefined,
              authorizationExpiryDate: authorised && choice === "VERIFIED" && expiry ? expiry : undefined,
            }),
          )
        }
      >
        {action.busy === "stage" ? t("common.saving") : choice === "VERIFIED" ? (stage === "BUSINESS" ? t("coordinator.review.passBusinessCheck") : t("coordinator.review.passAndVerify")) : choice === "REJECTED" ? t("common.reject") : choice ? t("common.sendRequest") : t("coordinator.review.chooseAResult")}
      </button>
    </>
  );
}

function InspectionPanel({ detail, action, apply, id }: { detail: SubjectDetail; action: Action; apply: Apply; id: string }) {
  const inspection = detail.area!.inspection;
  const [result, setResult] = useState("");
  let body: ReactNode;
  if (!inspection.requested) {
    body = (
      <button type="button" className="ph-btn" disabled={!!action.busy} onClick={() => void apply("inspect", () => coordinatorApi.requestInspection(id))}>
        {t("coordinator.review.assignFieldInspection")}
      </button>
    );
  } else if (!inspection.result) {
    body = (
      <>
        <Field label={t("coordinator.review.inspectionResult")}>
          <textarea rows={2} value={result} onChange={(event) => setResult(event.target.value)} />
        </Field>
        <button type="button" className="ph-btn ph-btn--primary" disabled={!!action.busy || !result.trim()} onClick={() => void apply("inspect", () => coordinatorApi.recordInspection(id, result.trim()))}>
          {t("coordinator.review.recordResult")}
        </button>
      </>
    );
  } else {
    body = (
      <p className="bf-callout">
        {inspection.result}
        <small className="ph-muted"> · {formatWhen(inspection.recordedAt)}</small>
      </p>
    );
  }
  return (
    <div className="vf-section">
      <h3 className="bf-h2">{t("coordinator.review.fieldInspection")}</h3>
      {body}
    </div>
  );
}

function ReverifyPanel({ action, onSend }: { action: Action; onSend: (reason: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <>
      <h2>{t("common.verified")}</h2>
      {open ? (
        <>
          <Field label={t("coordinator.review.reasonShownParty")} error={action.problem?.fields.reason}>
            <textarea rows={3} value={reason} autoFocus onChange={(event) => setReason(event.target.value)} />
          </Field>
          <div className="bf-stack">
            <button type="button" className="ph-btn ph-btn--warn" disabled={!!action.busy || !reason.trim()} onClick={() => void onSend(reason.trim())}>
              {t("coordinator.review.sendForReVerification")}
            </button>
            <button type="button" className="ph-btn" onClick={() => setOpen(false)}>
              {t("common.cancel")}
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="ph-btn" onClick={() => setOpen(true)}>
          {t("coordinator.review.requestReVerification")}
        </button>
      )}
    </>
  );
}
