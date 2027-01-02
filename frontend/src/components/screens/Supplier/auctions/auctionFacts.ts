// Facts worked out from the bids and results of one of my auctions (SUP-08). No screen here.
import type { AuctionAllocationView, BidView } from "@/lib/auction/api";

/** Highest price first, then who bid earlier. */
export const byPrice = (bids: BidView[]) => [...bids].sort((a, b) => Number(b.price) - Number(a.price) || a.submittedAt.localeCompare(b.submittedAt));

/** A bid the supplier may still give kilograms to: waiting, or passed over before a winner dropped out. */
export const choosable = (bid: BidView) => bid.status === "SUBMITTED" || bid.status === "REJECTED";

/** Kilograms already given to winners who confirmed or still have time to. */
export const givenKg = (allocations: AuctionAllocationView[]) =>
  allocations.filter((item) => item.status === "PENDING_CONFIRMATION" || item.status === "CONFIRMED").reduce((sum, item) => sum + Number(item.quantity), 0);

/** A first proposal of who gets what: the best price first, until the quantity runs out. */
export function suggestSplit(bids: BidView[], left: number) {
  const split: Record<string, number | null> = {};
  for (const bid of byPrice(bids.filter(choosable))) {
    const given = Math.min(Number(bid.quantity), left);
    split[bid.id] = given;
    left -= given;
  }
  return split;
}
