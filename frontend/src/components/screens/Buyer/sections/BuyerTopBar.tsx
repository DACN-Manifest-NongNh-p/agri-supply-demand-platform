// The buyer's top bar: one row of pages, with Market, Trading and Transactions opening a menu of their pages.
import { Building2, ChartLine, FileSignature, FileText, Gavel, Handshake, LayoutDashboard, ListOrdered, MapPin, Megaphone, MessageSquare, Package } from "lucide-react";
import { AreaTopBar, type NavItem } from "@/components/workspace/AreaTopBar";
import { STATUS_LABEL } from "@/lib/verification/labels";
import { useUnreadCount } from "@/lib/messageStore";
import { dismissNotice, pendingActions, SELF, useBuyerData } from "../model/store";

export function BuyerTopBar() {
  const data = useBuyerData();
  const unread = useUnreadCount(SELF);
  const pending = pendingActions(data);


  const verified = data.profile.status === "VERIFIED";
  const onMarket = data.lots.filter((lot) => lot.status === "PUBLISHED" || lot.status === "PARTIALLY_RESERVED").length;
  const openOrders = data.buyOrders.filter((order) => order.status === "OPEN" || order.status === "PARTIALLY_FILLED").length;
  const openDemands = data.demands.filter((demand) => ["PUBLISHED", "CLOSED", "UNDER_EVALUATION"].includes(demand.status)).length;
  const inProgress = data.transactions.filter((tx) => tx.status !== "COMPLETED" && tx.status !== "CANCELLED").length;

  const nav: NavItem[] = [
    {
      label: "Overview",
      summary: {
        text: "Your workspace at a glance: today's tasks on the dashboard, and where your business verification stands.",
        stats: [
          { label: "Business", value: STATUS_LABEL[data.profile.status] ?? data.profile.status, alert: !verified },
          { label: "Delivery points", value: data.addresses.length },
        ],
        action: verified ? { label: "Open dashboard", to: "/buyer" } : { label: "Finish verification", to: "/buyer/company" },
      },
      pages: [
        { label: "Dashboard", hint: "Tasks, figures and what is moving", to: "/buyer", end: true, icon: LayoutDashboard },
        { label: "Business profile", hint: "Your company, checked by a coordinator", to: "/buyer/company", icon: Building2 },
        { label: "Delivery points", hint: "Where you receive the goods", to: "/buyer/delivery-points", icon: MapPin },
      ],
    },
    {
      label: "Market",
      summary: {
        text: "Lots that verified suppliers have harvested and put on offer, and the prices the sessions cleared at.",
        stats: [
          { label: "Lots on offer", value: onMarket },
          { label: "Price points", value: data.prices.length },
        ],
        action: { label: "Browse the market", to: "/buyer/market" },
      },
      pages: [
        { label: "Supply lots", hint: "Verified suppliers' lots on offer", to: "/buyer/market", icon: Package },
        { label: "Price board", hint: "Clearing prices of the matching sessions", to: "/buyer/prices", icon: ChartLine },
      ],
    },
    {
      label: "Trading",
      summary: {
        text: "Three ways to buy: place an order for the session, post a demand for offers, or bid in an auction.",
        stats: [
          { label: "Open orders", value: openOrders },
          { label: "Live demands", value: openDemands },
        ],
        action: { label: "New buy order", to: "/buyer/orders/new" },
      },
      pages: [
        { label: "Buy orders", hint: "Buy at the market price, matched by session", to: "/buyer/orders", icon: ListOrdered, count: pending.matches.length },
        { label: "Demands", hint: "Ask suppliers for offers, pick the best", to: "/buyer/demands", icon: Megaphone, count: pending.toEvaluate.length + pending.counters.length + pending.declinedAwards.length },
        { label: "Auctions", hint: "Bid on a supplier's lot", to: "/buyer/auctions", icon: Gavel, count: pending.auctionResults.length },
      ],
    },
    {
      label: "Transactions",
      summary: {
        text: "Every confirmed trade, from the term sheet and contract to delivery and payment.",
        stats: [
          { label: "In progress", value: inProgress },
          { label: "All trades", value: data.transactions.length },
        ],
        action: { label: "See transactions", to: "/buyer/transactions" },
      },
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
