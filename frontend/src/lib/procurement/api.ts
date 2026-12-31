// Buyer-led procurement (SRD03 B3.1) on the backend: demands, proposals, negotiation rounds and awards. The
// views come back in the backend's shape; the mappers below turn them into the store types the pages use.
import { ApiError, apiRequest, getPublic } from "@/lib/api";
import { getSite } from "@/lib/site";
import type { Catalog } from "@/lib/supply/types";
import type { AwardAllocation, Criterion, Demand, HistoryEntry, Negotiation, Proposal, QualityGrade } from "@/components/screens/Buyer/model/types";
import type { DemandDraft, Errors, PublishDraft } from "@/components/screens/Buyer/model/validation";
import type { DeliveryMethod, MyProposal, OpenDemand, Round } from "@/components/screens/Supplier/model/types";
import { codeLabel, LOCALE, t } from "@/i18n";

// ── Server views ────────────────────────────────────────────────────────────

export type DemandView = {
  id: string;
  code: string;
  buyerId: string;
  buyerName: string;
  title: string | null;
  description: string | null;
  productId: number;
  productName: string;
  productNameVi: string | null;
  varietyId: number | null;
  varietyName: string | null;
  productDescription: string;
  quantity: number;
  unit: string;
  grade: string | null;
  qualityNotes: string | null;
  deliveryFrom: string;
  deliveryTo: string;
  deliveryLocation: string;
  budget: number | null;
  commercialTerms: string | null;
  certifications: string[];
  additionalRequirements: string | null;
  scope: "ALL_VERIFIED" | "RESTRICTED" | null;
  regions: string[];
  submissionDeadline: string | null;
  criteria: { type: string; weight: number; description: string | null }[];
  status: Demand["status"];
  createdAt: string;
  publishedAt: string | null;
  closedAt: string | null;
  closeReason: string | null;
  cancelReason: string | null;
  proposalCount: number;
};

export type RoundView = { round: number; by: "BUYER" | "SUPPLIER"; price: number | null; quantity: number | null; terms: string | null; note: string | null; status: Negotiation["status"]; at: string; respondedAt: string | null };

export type AllocationView = {
  id: string;
  demandCode: string;
  proposalCode: string;
  supplierId: string;
  supplierName: string;
  lotCode: string;
  quantity: number;
  price: number;
  terms: string | null;
  negotiated: boolean;
  status: AwardAllocation["status"];
  createdAt: string;
  deadline: string;
  respondedAt: string | null;
  declineReason: string | null;
  transactionCode: string | null;
};

export type ProposalView = {
  code: string;
  demandCode: string;
  supplierId: string;
  supplierName: string;
  lotId: string;
  lotCode: string;
  lotGrade: string | null;
  qualityDeclaration: string | null;
  quantity: number;
  unitPrice: number;
  qualityDescription: string | null;
  deliveryDate: string;
  deliveryLocation: string;
  deliveryMethod: DeliveryMethod;
  additionalTerms: string | null;
  status: Proposal["status"];
  submittedAt: string;
  withdrawnAt: string | null;
  invalidReason: string | null;
  rounds: RoundView[];
  agreedPrice: number;
  agreedQuantity: number;
  agreedTerms: string | null;
  evidence: { type: string; fileName: string }[];
  award: AllocationView | null;
};

export type DemandDetail = { demand: DemandView; proposals: ProposalView[]; allocations: AllocationView[] };
export type ProcurementBundle = { demands: DemandView[]; proposals: ProposalView[]; allocations: AllocationView[] };

// ── Calls ───────────────────────────────────────────────────────────────────

let catalog: Promise<Catalog> | null = null;
const loadCatalog = () => (catalog ??= getPublic<Catalog>("api/public/catalog").catch((error) => {
  catalog = null;
  throw error;
}));

/** The product and variety ids behind the names the forms use. */
async function ids(crop: string, variety?: string) {
  const productId = getSite().products.find((product) => product.name === crop)?.id ?? null;
  const varietyId = variety ? (await loadCatalog()).varieties.find((item) => item.crop === crop && item.name === variety)?.id ?? null : null;
  return { productId, varietyId };
}

const ms = (iso?: string | null) => (iso ? Date.parse(iso) : undefined);
const iso = (time: number) => new Date(time).toISOString();

async function demandBody(draft: DemandDraft) {
  return {
    ...(await ids(draft.crop, draft.variety)),
    productDescription: draft.productDescription,
    quantity: draft.quantity,
    grade: draft.qualityStandard ?? null,
    qualityNotes: draft.qualityNotes ?? null,
    deliveryFrom: draft.deliveryFrom,
    deliveryTo: draft.deliveryTo,
    deliveryLocation: draft.deliveryLocation,
    budget: draft.budget ?? null,
    commercialTerms: draft.commercialTerms ?? null,
    certifications: draft.requiredCertifications,
    additionalRequirements: draft.additionalRequirements ?? null,
  };
}

export const buyerProcurementApi = {
  bundle: () => apiRequest<ProcurementBundle>("api/buyer/procurement"),
  create: async (draft: DemandDraft) => apiRequest<DemandDetail>("api/buyer/demands", "POST", await demandBody(draft)),
  update: async (code: string, draft: DemandDraft) => apiRequest<DemandDetail>(`api/buyer/demands/${code}`, "PUT", await demandBody(draft)),
  publish: (code: string, draft: PublishDraft) =>
    apiRequest<DemandDetail>(`api/buyer/demands/${code}/publish`, "POST", {
      title: draft.title,
      description: draft.description,
      scope: draft.scope.kind === "REGIONS" ? "RESTRICTED" : "ALL_VERIFIED",
      regions: draft.scope.kind === "REGIONS" ? draft.scope.regions : [],
      submissionDeadline: Number.isFinite(draft.submissionDeadline) ? iso(draft.submissionDeadline) : null,
      criteria: draft.criteria.map((item) => ({ type: item.type, weight: item.weight })),
    }),
  close: (code: string, reason: string) => apiRequest<DemandDetail>(`api/buyer/demands/${code}/close`, "POST", { reason }),
  reopen: (code: string, deadline: number, reason: string) =>
    apiRequest<DemandDetail>(`api/buyer/demands/${code}/reopen`, "POST", { submissionDeadline: Number.isFinite(deadline) ? iso(deadline) : null, reason }),
  cancel: (code: string, reason: string) => apiRequest<DemandDetail>(`api/buyer/demands/${code}/cancel`, "POST", { reason }),
  startEvaluation: (code: string) => apiRequest<DemandDetail>(`api/buyer/demands/${code}/evaluation`, "POST"),
  award: (code: string, proposalCodes: string[]) => apiRequest<DemandDetail>(`api/buyer/demands/${code}/award`, "POST", { proposalCodes }),
  proposeTerms: (proposal: string, input: TermsInput) => apiRequest<DemandDetail>(`api/buyer/proposals/${proposal}/terms`, "POST", input),
  answerCounter: (proposal: string, answer: "ACCEPT" | "REJECT") => apiRequest<DemandDetail>(`api/buyer/proposals/${proposal}/counter-answer`, "POST", { answer }),
  counter: (proposal: string, input: TermsInput) => apiRequest<DemandDetail>(`api/buyer/proposals/${proposal}/counter`, "POST", input),
  withdrawTerms: (proposal: string) => apiRequest<DemandDetail>(`api/buyer/proposals/${proposal}/withdraw-terms`, "POST"),
};

export type TermsInput = { price?: number; quantity?: number; terms?: string; note?: string };

export type ProposalInput = { lotId: string; quantity: number; price: number; deliveryDate: string; deliveryMethod: DeliveryMethod; terms?: string };

export const supplierProcurementApi = {
  bundle: () => apiRequest<ProcurementBundle>("api/supplier/procurement"),
  submit: (demandCode: string, input: ProposalInput) => apiRequest<ProposalView>(`api/supplier/demands/${demandCode}/proposals`, "POST", input),
  withdraw: (code: string) => apiRequest<ProposalView>(`api/supplier/proposals/${code}/withdraw`, "POST"),
  answerRound: (code: string, answer: "ACCEPT" | "REJECT") => apiRequest<ProposalView>(`api/supplier/proposals/${code}/round-answer`, "POST", { answer }),
  counter: (code: string, input: TermsInput) => apiRequest<ProposalView>(`api/supplier/proposals/${code}/counter`, "POST", input),
  answerAward: (code: string, answer: "CONFIRM" | "DECLINE", reason?: string) =>
    apiRequest<ProposalView>(`api/supplier/proposals/${code}/award-answer`, "POST", { answer, reason: reason ?? null }),
};

/** A failed call as the errors the forms show: the field messages, and the overall message under "form". */
export function errorsOf(error: unknown): Errors {
  if (error instanceof ApiError) {
    const fields = { ...error.fields };
    // The server names the product by id; the form by name.
    if (fields.productId) fields.crop = fields.productId;
    if (fields.varietyId) fields.variety = fields.varietyId;
    if (fields.lotId) fields.lotCode = fields.lotId;
    return { ...fields, form: fields.form ?? error.message };
  }
  return { form: error instanceof Error ? error.message : t("common.somethingWentWrong") };
}

// ── Mappers to the store types ──────────────────────────────────────────────

/** A history drawn from the demand's own timestamps (the design keeps no separate log). */
function demandHistory(view: DemandView): HistoryEntry[] {
  const entries: HistoryEntry[] = [{ at: ms(view.createdAt)!, by: "BUYER", action: t("procurement.draftCreated") }];
  if (view.publishedAt) entries.push({ at: ms(view.publishedAt)!, by: "BUYER", action: t("common.published") });
  if (view.closedAt) entries.push({ at: ms(view.closedAt)!, by: view.closeReason ? "BUYER" : "SYSTEM", action: view.closeReason ? t("procurement.closedEarly") : t("procurement.closedSubmissionDeadline"), note: view.closeReason ?? undefined });
  if (view.cancelReason) entries.push({ at: Date.now(), by: "BUYER", action: t("common.cancelled"), note: view.cancelReason });
  return entries;
}

export function toDemand(view: DemandView): Demand {
  return {
    code: view.code,
    crop: view.productName,
    variety: view.varietyName ?? undefined,
    productDescription: view.productDescription,
    quantity: Number(view.quantity),
    unit: "kg",
    qualityStandard: (view.grade as QualityGrade | null) ?? undefined,
    qualityNotes: view.qualityNotes ?? undefined,
    deliveryFrom: view.deliveryFrom,
    deliveryTo: view.deliveryTo,
    deliveryLocation: view.deliveryLocation,
    budget: view.budget === null ? undefined : Number(view.budget),
    commercialTerms: view.commercialTerms ?? undefined,
    requiredCertifications: view.certifications,
    additionalRequirements: view.additionalRequirements ?? undefined,
    title: view.title ?? undefined,
    description: view.description ?? undefined,
    scope: view.scope === "RESTRICTED" ? { kind: "REGIONS", regions: view.regions } : { kind: "ALL" },
    submissionDeadline: ms(view.submissionDeadline),
    criteria: view.criteria.filter((item) => item.type !== "OTHER").map((item) => ({ type: item.type as Criterion["type"], weight: Number(item.weight) })),
    status: view.status,
    createdAt: ms(view.createdAt)!,
    publishedAt: ms(view.publishedAt),
    closedAt: ms(view.closedAt),
    closeReason: view.closeReason ?? undefined,
    cancelReason: view.cancelReason ?? undefined,
    history: demandHistory(view),
  };
}

const toNegotiation = (round: RoundView): Negotiation => ({
  round: round.round,
  by: round.by,
  price: round.price === null ? undefined : Number(round.price),
  quantity: round.quantity === null ? undefined : Number(round.quantity),
  terms: round.terms ?? undefined,
  note: round.note ?? undefined,
  status: round.status,
  at: ms(round.at)!,
  respondedAt: ms(round.respondedAt),
});

export function toProposal(view: ProposalView): Proposal {
  return {
    code: view.code,
    demandCode: view.demandCode,
    supplier: view.supplierName,
    lotCode: view.lotCode,
    quantity: Number(view.quantity),
    unitPrice: Number(view.unitPrice),
    qualityDescription: view.qualityDescription ?? "",
    qualityEvidence: view.qualityDeclaration === "DOCUMENT_VERIFIED" ? "DOCUMENT_VERIFIED" : "SELF_DECLARED",
    deliveryDate: view.deliveryDate,
    deliveryLocation: view.deliveryLocation,
    deliveryMethod: view.deliveryMethod,
    evidence: view.evidence.map((item) => ({ type: item.type, name: item.fileName })),
    additionalTerms: view.additionalTerms ?? undefined,
    status: view.status,
    submittedAt: ms(view.submittedAt)!,
    invalidReason: view.invalidReason ?? undefined,
    negotiations: view.rounds.map(toNegotiation),
    agreed: { price: Number(view.agreedPrice), quantity: Number(view.agreedQuantity), terms: view.agreedTerms ?? undefined },
  };
}

export function toAllocation(view: AllocationView): AwardAllocation {
  return {
    id: view.id,
    demandCode: view.demandCode,
    proposalCode: view.proposalCode,
    supplier: view.supplierName,
    lotCode: view.lotCode,
    quantity: Number(view.quantity),
    price: Number(view.price),
    terms: view.terms ?? undefined,
    negotiated: view.negotiated,
    status: view.status,
    createdAt: ms(view.createdAt)!,
    deadline: ms(view.deadline)!,
    respondedAt: ms(view.respondedAt),
    declineReason: view.declineReason ?? undefined,
  };
}

export function toOpenDemand(view: DemandView): OpenDemand {
  return {
    code: view.code,
    buyer: view.buyerName,
    title: view.title ?? view.productName,
    crop: view.productName,
    variety: view.varietyName ?? undefined,
    grade: (view.grade as QualityGrade | null) ?? undefined,
    quantity: Number(view.quantity),
    deliveryFrom: view.deliveryFrom,
    deliveryTo: view.deliveryTo,
    deliveryLocation: view.deliveryLocation,
    certifications: view.certifications,
    criteria: view.criteria.filter((item) => item.type !== "OTHER").map((item) => ({ type: item.type as Criterion["type"], weight: Number(item.weight) })),
    deadline: ms(view.submissionDeadline) ?? 0,
    status: view.status === "DRAFT" || view.status === "NO_PROPOSAL" ? "CLOSED" : view.status,
    notes: [view.description, view.qualityNotes, view.additionalRequirements].filter(Boolean).join(" · ") || undefined,
  };
}

export function toMyProposal(view: ProposalView): MyProposal {
  const rounds: Round[] = view.rounds.map((round) => ({
    round: round.round,
    by: round.by,
    price: round.price === null ? undefined : Number(round.price),
    quantity: round.quantity === null ? undefined : Number(round.quantity),
    note: round.note ?? round.terms ?? undefined,
    status: round.status,
    at: ms(round.at)!,
  }));
  const history: HistoryEntry[] = [{ at: ms(view.submittedAt)!, by: "SUPPLIER", action: t("common.submitted") }];
  view.rounds.forEach((round) => {
    history.push({ at: ms(round.at)!, by: round.by, action: round.by === "BUYER" ? t("procurement.buyerProposedOtherTerms") : t("procurement.youProposedOtherTerms") });
    if (round.respondedAt && round.status !== "PENDING") history.push({ at: ms(round.respondedAt)!, by: round.by === "BUYER" ? "SUPPLIER" : "BUYER", action: t("procurement.roundStatus", { round: round.round, status: codeLabel(round.status) }) });
  });
  if (view.withdrawnAt) history.push({ at: ms(view.withdrawnAt)!, by: "SUPPLIER", action: t("common.withdrawn") });
  if (view.award) {
    history.push({ at: ms(view.award.createdAt)!, by: "BUYER", action: t("procurement.confirmedTheAward"), note: t("procurement.quantityKg", { quantity: Number(view.award.quantity).toLocaleString(LOCALE) }) });
    if (view.award.respondedAt) history.push({ at: ms(view.award.respondedAt)!, by: view.award.declineReason === "Not confirmed before the deadline" ? "SYSTEM" : "SUPPLIER", action: view.award.status === "CONFIRMED" ? t("procurement.confirmedTheAward") : t("procurement.declinedTheAward"), note: view.award.declineReason ?? undefined });
  }
  return {
    code: view.code,
    demandCode: view.demandCode,
    lotCode: view.lotCode,
    lotId: view.lotId,
    quantity: Number(view.quantity),
    price: Number(view.unitPrice),
    deliveryDate: view.deliveryDate,
    deliveryMethod: view.deliveryMethod,
    terms: view.additionalTerms ?? undefined,
    status: view.status,
    submittedAt: ms(view.submittedAt)!,
    rounds,
    history: history.sort((a, b) => a.at - b.at),
    award: view.award
      ? { quantity: Number(view.award.quantity), price: Number(view.award.price), deadline: ms(view.award.deadline)!, status: view.award.status, reason: view.award.declineReason ?? undefined, transactionCode: view.award.transactionCode ?? undefined }
      : undefined,
  };
}
