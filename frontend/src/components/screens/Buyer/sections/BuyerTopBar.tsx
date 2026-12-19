// The buyer's top bar: one row of pages, with Market, Trading and Transactions opening a menu of their pages.
import { Building2, ChartLine, FileSignature, FileText, Gavel, Handshake, House, ListOrdered, MapPin, Megaphone, MessageSquare, Package } from "lucide-react";
import { AreaTopBar, type NavItem } from "@/components/workspace/AreaTopBar";
import { useUnreadCount } from "@/lib/messageStore";
import { dismissNotice, pendingActions, SELF, useBuyerData } from "../model/store";

export function BuyerTopBar() {
  const data = useBuyerData();
  const unread = useUnreadCount(SELF);
  const pending = pendingActions(data);

  const nav: NavItem[] = [
    { label: "Home", to: "/buyer", end: true, icon: House },
    {
      label: "Market",
      pages: [
        { label: "Supply lots", hint: "Verified suppliers' lots on offer", to: "/buyer/market", icon: Package },
        { label: "Price board", hint: "Clearing prices of the matching sessions", to: "/buyer/prices", icon: ChartLine },
      ],
    },
    {
      label: "Trading",
      pages: [
        { label: "Buy orders", hint: "Buy at the market price, matched by session", to: "/buyer/orders", icon: ListOrdered, count: pending.matches.length },
        { label: "Demands", hint: "Ask suppliers for offers, pick the best", to: "/buyer/demands", icon: Megaphone, count: pending.toEvaluate.length + pending.counters.length + pending.declinedAwards.length },
        { label: "Auctions", hint: "Bid on a supplier's lot", to: "/buyer/auctions", icon: Gavel, count: pending.auctionResults.length },
      ],
    },
    {
      label: "Transactions",
      pages: [
        { label: "All transactions", hint: "Confirmed trades, from terms to payment", to: "/buyer/transactions", icon: Handshake },
        { label: "Term sheets", hint: "The terms agreed with each supplier", to: "/buyer/term-sheets", icon: FileSignature },
        { label: "Contracts", hint: "Contracts to confirm and their amendments", to: "/buyer/contracts", icon: FileText },
      ],
    },
    { label: "Messages", to: "/buyer/messages", icon: MessageSquare, count: unread },
  ];

  return (
    <AreaTopBar
      area="buyer"
      audience="BUYER"
      roleLabel="Buyer"
      nav={nav}
      menu={[
        { label: "Business profile & verification", to: "/buyer/company", icon: Building2 },
        { label: "Delivery points", to: "/buyer/delivery-points", icon: MapPin },
      ]}
      notices={data.notices}
      onDismiss={dismissNotice}
    />
  );
}
