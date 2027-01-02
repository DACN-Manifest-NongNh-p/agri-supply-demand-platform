// Supplier-led auctions from the buyer's side (BUY-06, SRD03 B3.2). A buyer receives the highest price and the
// number of bidders, and only its own bids and results.
import { apiRequest } from "@/lib/api";

export type AuctionStatus = "DRAFT" | "SCHEDULED" | "ACTIVE" | "ENDED" | "PENDING_CONFIRMATION" | "COMPLETED" | "NO_WINNER" | "CANCELLED";

export type AuctionView = {
  code: string;
  name: string;
  description: string | null;
  lotId: string;
  lotCode: string;
  supplierId: string;
  supplierName: string;
  productName: string;
  varietyName: string | null;
  grade: string | null;
  province: string | null;
  quantity: number;
  minimumBidQuantity: number;
  startingPrice: number;
  startAt: string;
  endAt: string;
  endedAt: string | null;
  deliveryLocation: string;
  deliveryTerms: string | null;
  additionalConditions: string | null;
  status: AuctionStatus;
  cancelReason: string | null;
  bidders: number;
  /** Null until someone bids. */
  highestPrice: number | null;
  originChecked: boolean;
  /** Kilograms the winners confirmed. */
  confirmedQuantity: number | null;
};

export type BidStatus = "SUBMITTED" | "ACCEPTED" | "REJECTED" | "CONFIRMED" | "WITHDRAWN" | "DECLINED" | "EXPIRED";

export type BidView = {
  id: string;
  code: string;
  buyerId: string;
  buyerName: string;
  deliveryPreference: string | null;
  auctionCode: string;
  price: number;
  quantity: number;
  conditions: string | null;
  status: BidStatus;
  submittedAt: string;
  updatedAt: string;
  changes: { no: number; oldPrice: number; oldQuantity: number; changedAt: string }[];
};

export type AuctionAllocationView = {
  id: string;
  auctionCode: string;
  bidId: string;
  bidCode: string;
  buyerId: string;
  buyerName: string;
  quantity: number;
  price: number;
  status: "PENDING_CONFIRMATION" | "CONFIRMED" | "DECLINED" | "EXPIRED";
  due: string | null;
  transactionCode: string | null;
};

export type AuctionBundle = { auctions: AuctionView[]; bids: BidView[]; allocations: AuctionAllocationView[] };

const auction = (code: string) => `api/buyer/auctions/${encodeURIComponent(code)}`;

export const buyerAuctionApi = {
  list: () => apiRequest<AuctionBundle>("api/buyer/auctions"),
  get: (code: string) => apiRequest<AuctionBundle>(auction(code)),
  bid: (code: string, body: { price: number; quantity: number; conditions: string | null }) => apiRequest<AuctionBundle>(`${auction(code)}/bid`, "POST", body),
  withdrawBid: (code: string) => apiRequest<AuctionBundle>(`${auction(code)}/withdraw-bid`, "POST"),
  answer: (allocationId: string, answer: "CONFIRM" | "DECLINE", reason?: string) => apiRequest<AuctionBundle>(`api/buyer/auction-allocations/${allocationId}/answer`, "POST", { answer, reason }),
};

/** The buyer's bid on an auction: the one it can still change, or the latest that was not withdrawn. */
export function myBid(bids: BidView[], auctionCode: string) {
  const own = bids.filter((bid) => bid.auctionCode === auctionCode);
  return own.find((bid) => bid.status !== "WITHDRAWN") ?? own[0];
}

/** A result still waiting for the buyer's answer, before its deadline. */
export const pendingAllocation = (allocations: AuctionAllocationView[], auctionCode: string, now = Date.now()) =>
  allocations.find((item) => item.auctionCode === auctionCode && item.status === "PENDING_CONFIRMATION" && (!item.due || Date.parse(item.due) > now));

// ── Supplier side (SUP-08) ──────────────────────────────────────────────────

export type AuctionInput = {
  lotId: string | null;
  name: string;
  quantity: number | null;
  minimumBidQuantity: number | null;
  startingPrice: number | null;
  startAt: string | null;
  endAt: string | null;
  deliveryLocation: string;
  additionalConditions: string | null;
};

const own = (code: string) => `api/supplier/auctions/${encodeURIComponent(code)}`;

export const supplierAuctionApi = {
  list: () => apiRequest<AuctionBundle>("api/supplier/auctions"),
  get: (code: string) => apiRequest<AuctionBundle>(own(code)),
  create: (input: AuctionInput) => apiRequest<AuctionBundle>("api/supplier/auctions", "POST", input),
  update: (code: string, input: AuctionInput) => apiRequest<AuctionBundle>(own(code), "PUT", input),
  remove: (code: string) => apiRequest<void>(own(code), "DELETE"),
  publish: (code: string) => apiRequest<AuctionBundle>(`${own(code)}/publish`, "POST"),
  cancel: (code: string, reason: string) => apiRequest<AuctionBundle>(`${own(code)}/cancel`, "POST", { reason }),
  end: (code: string, reason: string) => apiRequest<AuctionBundle>(`${own(code)}/end`, "POST", { reason }),
  allocate: (code: string, allocations: { bidId: string; quantity: number }[]) => apiRequest<AuctionBundle>(`${own(code)}/allocate`, "POST", { allocations }),
  finish: (code: string) => apiRequest<AuctionBundle>(`${own(code)}/finish`, "POST"),
};
