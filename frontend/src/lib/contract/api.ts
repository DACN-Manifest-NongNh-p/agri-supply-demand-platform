// Term sheet, contract and amendments of one order (BUY-09, SUP-11).
import { apiRequest } from "@/lib/api";
import type { AdditionalTerms, AmendmentStatus, ContractSigningStatus, ContractStatus, PartySide, TermSheetStatus, TermSheetVersionStatus, TransactionSnapshot } from "./types";

export type Transaction = Omit<TransactionSnapshot, "confirmedAt" | "sourceRef"> & { confirmedAt: string | null; sourceRef: string | null };

export type TermSheetView = {
  code: string;
  status: TermSheetStatus;
  currentVersion: number;
  transaction: Transaction;
  /** null for the buyer until the supplier has sent a first version. */
  terms: AdditionalTerms | null;
  lastComment: string | null;
  revisionRounds: number;
  dueAt: string | null;
  overdue: boolean;
  submittedAt: string | null;
  confirmedAt: string | null;
};

export type TermVersion = {
  versionNo: number;
  status: TermSheetVersionStatus;
  terms: AdditionalTerms;
  changeReason: string | null;
  submittedAt: string;
  reviewResult: "CONFIRMED" | "REVISION_REQUESTED" | null;
  reviewComment: string | null;
  reviewedAt: string | null;
};

export type ContractParty = {
  role: PartySide;
  name: string;
  representative: string | null;
  position: string | null;
  taxCode: string | null;
  address: string | null;
  /** Given only while the contract is active. */
  phone: string | null;
  email: string | null;
  signing: ContractSigningStatus;
  signedAt: string | null;
};

export type ContractView = {
  code: string;
  /** PENDING_SIGNING is only found in older data and means PENDING_REVIEW. */
  status: ContractStatus | "PENDING_SIGNING";
  effectiveDate: string;
  expiryDate: string;
  createdAt: string;
  activatedAt: string | null;
  transaction: Transaction;
  terms: AdditionalTerms;
  termSheetVersion: number;
  parties: ContractParty[];
  dueAt: string | null;
  overdue: boolean;
};

export type Amendment = {
  id: string;
  code: string;
  description: string;
  status: AmendmentStatus;
  proposedBy: PartySide;
  createdAt: string;
  approvedAt: string | null;
};

const EMPTY: AdditionalTerms = {
  packaging: { specification: "", material: "", unitWeight: "", labelling: "" },
  storage: { temperature: "", humidityAndVentilation: "", preHandoverRequirement: "" },
  transportation: { deliveryLocation: "", deliveryFrom: "", deliveryTo: "", deliveryMethod: "" as never, transportCostBy: "" as never, vehicleAndLoading: "" },
  inspection: { method: "", timingAndLocation: "", evaluationNotes: "" },
  acceptance: { criteria: [], tolerancePercent: null as never, acceptanceWindow: "" },
  rejection: { conditions: "", handlingProcedure: "" },
  settlement: { paymentMethod: "", instalments: [], requiredDocuments: "" },
  otherTerms: { penalties: "", disputeResolution: "", notes: "" },
};

/** Stored terms may leave out a group, a list or a field; the screens always find them. */
export function fullTerms(terms: AdditionalTerms | null): AdditionalTerms {
  const full = Object.fromEntries(
    Object.entries(EMPTY).map(([group, empty]) => {
      const stored = Object.entries(terms?.[group as keyof AdditionalTerms] ?? {}).filter(([, value]) => value != null);
      return [group, { ...empty, ...Object.fromEntries(stored) }];
    }),
  ) as AdditionalTerms;
  full.settlement.instalments = full.settlement.instalments.map((item) => ({ ...item, label: item.label ?? "" }));
  return full;
}

/** Empty choices and dates go as null: the API keeps an unfinished draft as it is. */
export function draftBody(terms: AdditionalTerms) {
  const { transportation: transport, acceptance } = terms;
  return {
    ...terms,
    transportation: {
      ...transport,
      deliveryFrom: transport.deliveryFrom || null,
      deliveryTo: transport.deliveryTo || null,
      deliveryMethod: transport.deliveryMethod || null,
      transportCostBy: transport.transportCostBy || null,
    },
    acceptance: { ...acceptance, criteria: acceptance.criteria.filter((line) => line.trim()) },
  };
}

const trade = (code: string, path: string) => `api/trades/${encodeURIComponent(code)}/${path}`;
const post = <T,>(path: string, body?: unknown) => apiRequest<T>(path, "POST", body);

export const termSheetApi = {
  get: async (code: string) => {
    const view = await apiRequest<TermSheetView>(trade(code, "term-sheet"));
    return { ...view, terms: view.terms && fullTerms(view.terms) };
  },
  versions: async (code: string) => (await apiRequest<TermVersion[]>(trade(code, "term-sheet/versions"))).map((version) => ({ ...version, terms: fullTerms(version.terms) })),
  save: (code: string, terms: AdditionalTerms) => apiRequest<TermSheetView>(trade(code, "term-sheet"), "PUT", draftBody(terms)),
  submit: (code: string, changeReason: string) => post<TermSheetView>(trade(code, "term-sheet/submit"), { changeReason }),
  requestRevision: (code: string, comment: string) => post<TermSheetView>(trade(code, "term-sheet/request-revision"), { comment }),
  confirm: (code: string) => post<ContractView>(trade(code, "term-sheet/confirm")),
};

export const contractApi = {
  get: async (code: string) => {
    const view = await apiRequest<ContractView>(trade(code, "contract"));
    return { ...view, terms: fullTerms(view.terms) };
  },
  confirm: (code: string) => post<ContractView>(trade(code, "contract/confirm")),
  reject: (code: string, reason: string) => post<ContractView>(trade(code, "contract/reject"), { reason }),
  amendments: (code: string) => apiRequest<Amendment[]>(trade(code, "contract/amendments")),
  propose: (code: string, description: string) => post<Amendment[]>(trade(code, "contract/amendments"), { description }),
  approve: (id: string) => post<Amendment[]>(`api/contract-amendments/${id}/approve`),
  turnDown: (id: string, reason: string) => post<Amendment[]>(`api/contract-amendments/${id}/reject`, { reason }),
  withdraw: (id: string) => post<Amendment[]>(`api/contract-amendments/${id}/withdraw`),
};
