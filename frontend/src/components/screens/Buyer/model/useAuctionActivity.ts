// The buyer's live auction bids and the results waiting for an answer, as the menu and the home page show them.
import { useNow } from "@/components/orders/useNow";
import { buyerAuctionApi } from "@/lib/auction/api";
import { useResource } from "@/lib/verification/api";
import { shownStatus } from "./auctionText";

export function useAuctionActivity(deps: unknown[] = []) {
  const bundle = useResource(() => buyerAuctionApi.list(), deps);
  const now = useNow(30_000);
  const open = new Set((bundle.data?.auctions ?? []).filter((auction) => shownStatus(auction, now) === "ACTIVE").map((auction) => auction.code));
  return {
    waiting: (bundle.data?.allocations ?? []).filter((item) => item.status === "PENDING_CONFIRMATION" && (!item.due || Date.parse(item.due) > now)),
    bids: (bundle.data?.bids ?? []).filter((bid) => bid.status === "SUBMITTED" && open.has(bid.auctionCode)),
  };
}
