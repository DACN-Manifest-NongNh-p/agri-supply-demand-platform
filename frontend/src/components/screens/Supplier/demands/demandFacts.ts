// Facts worked out from a buyer demand, my lots and my proposal (SUP-07). No screen here.
import type { ProposalView, DemandView } from "@/lib/procurement/api";
import type { LotSummary } from "@/lib/supply/types";
import { inKg } from "../supply/lotFacts";

/** My lots that can be offered: on sale, of the same produce and, when the buyer named one, the same variety. */
export const matchingLots = (demand: Pick<DemandView, "productName" | "varietyName">, lots: LotSummary[]) =>
  lots.filter((lot) => lot.offering && lot.productName === demand.productName && (!demand.varietyName || lot.varietyName === demand.varietyName));

export const freeKg = (lot: LotSummary) => inKg(lot.availableQuantity, lot.quantityUnit);

/** Whether what is free on my matching lots covers what the buyer asks. */
export function fitOf(demand: DemandView, lots: LotSummary[]) {
  const free = matchingLots(demand, lots).reduce((sum, lot) => sum + freeKg(lot), 0);
  return free >= Number(demand.quantity) ? "full" : free > 0 ? "part" : "none";
}

/** Open to a new proposal. */
export const takesProposals = (demand: DemandView, now = Date.now()) =>
  demand.status === "PUBLISHED" && (!demand.submissionDeadline || Date.parse(demand.submissionDeadline) > now);

/** The server's note on an allocation that ran out of time. */
const LAPSED = "Not confirmed before the deadline";

/** Where my proposal stands, as a code of the "supplierProposal" status group: the award or a round outranks the status. */
export function proposalState(proposal: ProposalView) {
  if (proposal.award) {
    if (proposal.award.status === "PENDING_SUPPLIER_CONFIRMATION") return "AWARD_PENDING";
    if (proposal.award.status === "CONFIRMED") return "AWARD_CONFIRMED";
    return proposal.award.declineReason === LAPSED ? "AWARD_LAPSED" : "AWARD_DECLINED";
  }
  const round = proposal.rounds.at(-1);
  if (round?.status === "PENDING" && proposal.status === "UNDER_REVIEW") return round.by === "BUYER" ? "ANSWER" : "WAIT_BUYER";
  return proposal.status;
}

export const waitsForMe = (proposal: ProposalView) => ["AWARD_PENDING", "ANSWER"].includes(proposalState(proposal));

/** The province at the end of a delivery address line. */
export const provinceOf = (line: string) => line.split(",").at(-1)!.trim();
