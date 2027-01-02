// Confirmed trades as either side reads them (BUY-08, SUP-10): the order, its term sheet and contract state.
import { apiRequest } from "@/lib/api";
import type { Mechanism } from "@/lib/fulfilmentStore";
import type { ContractSigningStatus, ContractStatus, TermSheetStatus } from "@/lib/contract/types";

export type TradeSummary = {
  code: string;
  sourceMechanism: Mechanism;
  sourceCode: string | null;
  side: "BUYER" | "SUPPLIER";
  counterpartName: string;
  counterpartId: string;
  counterpartProvince: string | null;
  lotCode: string;
  productName: string;
  productNameVi: string | null;
  varietyName: string | null;
  /** In kg, ₫/kg and ₫. */
  quantity: number;
  agreedPrice: number;
  totalAmount: number;
  /** Where the order stands on the server; what comes after an active contract is kept in the browser for now. */
  step: "TERM_SHEET" | "CONTRACT" | "FULFILMENT";
  termSheetStatus: TermSheetStatus | null;
  contractStatus: ContractStatus | null;
  mySigning: ContractSigningStatus | null;
  otherSigning: ContractSigningStatus | null;
  turn: "ME" | "OTHER" | "BOTH" | null;
  dueAt: string | null;
  overdue: boolean;
  confirmedAt: string;
  contractCreatedAt: string | null;
  contractCode: string | null;
};

export type TradeEventType = "ORDER_CREATED" | "TERM_SHEET_SUBMITTED" | "TERM_SHEET_CONFIRMED" | "REVISION_REQUESTED" | "CONTRACT_SIGNED" | "CONTRACT_ACTIVATED";

export type TradeDetail = {
  summary: TradeSummary;
  qualityTerms: string | null;
  deliveryTerms: string;
  additionalTerms: string | null;
  originChecked: boolean;
  buyerName: string;
  supplierName: string;
  counterpart: { name: string; province: string | null; verified: boolean; phone: string | null; email: string | null };
  termSheetVersion: number;
  contractCode: string | null;
  activatedAt: string | null;
  events: { type: TradeEventType; actor: string | null; at: string; note: string | null }[];
};

type TradePage = { items: TradeSummary[]; total: number };

export const tradeApi = {
  /** Every order of the signed-in user, those waiting for them first. */
  all: async () => {
    const items: TradeSummary[] = [];
    for (let page = 0; ; page++) {
      const next = await apiRequest<TradePage>(`api/trades?page=${page}&size=50`);
      items.push(...next.items);
      if (next.items.length === 0 || items.length >= next.total) return items;
    }
  },
  get: (code: string) => apiRequest<TradeDetail>(`api/trades/${encodeURIComponent(code)}`),
};
