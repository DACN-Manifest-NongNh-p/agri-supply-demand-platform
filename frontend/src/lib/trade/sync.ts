// Keeps the browser record of an order in step with what the server says, until transport, acceptance and payment have
// their own API.
import { syncFulfilmentFromTrade, type Side } from "@/lib/fulfilmentStore";
import type { TradeDetail } from "./api";
import { deliveryText, qualityText } from "./text";

export function syncTrade(data: TradeDetail, side: Side) {
  const trade = data.summary;
  const time = (value: string | null) => (value ? Date.parse(value) : null);
  const [mine, theirs] = [trade.mySigning ?? "PENDING", trade.otherSigning ?? "PENDING"];
  syncFulfilmentFromTrade(
    {
      code: trade.code,
      mechanism: trade.sourceMechanism,
      buyer: data.buyerName,
      supplier: data.supplierName,
      lotCode: trade.lotCode,
      crop: trade.productName,
      variety: trade.varietyName ?? "",
      quantity: Number(trade.quantity),
      price: Number(trade.agreedPrice),
      deliveryTerms: deliveryText(data.deliveryTerms),
      createdAt: Date.parse(trade.confirmedAt),
      sourceRef: trade.sourceCode ?? undefined,
      qualityTerms: data.qualityTerms ? qualityText(data.qualityTerms) : undefined,
    },
    side,
    {
      termSheetStatus: trade.termSheetStatus,
      termSheetVersion: data.termSheetVersion,
      contractCode: data.contractCode,
      contractStatus: trade.contractStatus,
      contractCreatedAt: time(trade.contractCreatedAt),
      activatedAt: time(data.activatedAt),
      signings: side === "BUYER" ? { BUYER: mine, SUPPLIER: theirs } : { SUPPLIER: mine, BUYER: theirs },
    },
  );
}
