// Where an order stands and whose turn it is (BUY-08, SUP-10). The server knows up to the contract; transport,
// acceptance and payment are read from the record kept in this browser until those screens have their own API.
import { nextStep, stageOf, type Fulfilment, type Side } from "@/lib/fulfilmentStore";
import type { TradeSummary } from "@/lib/trade/api";

export type OrderStage = "WAITING_CONTRACT" | "SHIPPING" | "WAITING_ACCEPTANCE" | "SETTLING" | "DONE" | "DISPUTED" | "EXPIRED" | "CANCELLED";

/** The ?stage= values the home page links with. */
export const STAGE_PARAM: Record<string, OrderStage> = { CONTRACT: "WAITING_CONTRACT", TRANSPORT: "SHIPPING", ACCEPTANCE: "WAITING_ACCEPTANCE", SETTLEMENT: "SETTLING", DONE: "DONE" };

const STOPPED = ["CANCELLED", "TERMINATED"];
/** Stages with nothing left for either side to do. */
export const CLOSED: OrderStage[] = ["DONE", "EXPIRED", "CANCELLED"];

export function orderStage(trade: TradeSummary, record?: Fulfilment): OrderStage {
  if (trade.termSheetStatus === "CANCELLED" || (trade.contractStatus && STOPPED.includes(trade.contractStatus)) || record?.cancelled) return "CANCELLED";
  // An expired contract says nothing about whether the goods were delivered or paid for.
  if (trade.contractStatus === "EXPIRED") return "EXPIRED";
  if (trade.step !== "FULFILMENT") return "WAITING_CONTRACT";
  // A record that has no contract yet is an old draft: it knows nothing about delivery.
  if (!record?.contract) return "SHIPPING";
  if (record.acceptance?.status === "DISCREPANCY_PROCESSING" || record.settlement?.status === "DISPUTED") return "DISPUTED";
  const stage = stageOf(record);
  if (stage === "ACCEPTANCE") return "WAITING_ACCEPTANCE";
  if (stage === "SETTLEMENT" || stage === "PAYMENT") return "SETTLING";
  return stage === "COMPLETED" ? "DONE" : "SHIPPING";
}

/** Whether the side looking at the order has something to do now. */
export function isMyTurn(trade: TradeSummary, record?: Fulfilment): boolean {
  const stage = orderStage(trade, record);
  if (CLOSED.includes(stage)) return false;
  if (trade.step !== "FULFILMENT") return trade.turn === "ME" || trade.turn === "BOTH";
  return !!record?.contract && nextStep(record).who === (trade.side as Side);
}
