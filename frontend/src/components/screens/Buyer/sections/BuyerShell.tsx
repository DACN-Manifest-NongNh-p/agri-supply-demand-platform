// The buyer's menu: Overview, Market, Trading and Transactions, each opening a panel with its pages.
import type { ReactNode } from "react";
import { Building2, ChartLine, FileSignature, FileText, Gavel, Handshake, House, LayoutDashboard, ListOrdered, Megaphone, Package, ShieldCheck, ShoppingBasket, Sprout, Warehouse } from "lucide-react";
import { AreaShell } from "@/components/workspace/AreaShell";
import type { NavItem } from "@/components/workspace/nav";
import { STATUS_LABEL } from "@/lib/verification/labels";
import { dismissNotice, pendingActions, SELF, useBuyerData } from "../model/store";
import { t } from "@/i18n";

export function BuyerShell({ children }: { children: ReactNode }) {
  const data = useBuyerData();
  const pending = pendingActions(data);

  const verified = data.profile.status === "VERIFIED";
  const onMarket = data.lots.filter((lot) => lot.status === "PUBLISHED" || lot.status === "PARTIALLY_RESERVED").length;
  const openOrders = data.buyOrders.filter((order) => order.status === "OPEN" || order.status === "PARTIALLY_FILLED").length;
  const openDemands = data.demands.filter((demand) => ["PUBLISHED", "CLOSED", "UNDER_EVALUATION"].includes(demand.status)).length;
  const inProgress = data.transactions.filter((tx) => tx.status !== "COMPLETED" && tx.status !== "CANCELLED").length;

  const nav: NavItem[] = [
    {
      label: t("common.overview"),
      icon: House,
      summary: {
        stats: [
          { label: t("common.business"), value: STATUS_LABEL[data.profile.status] ?? data.profile.status, alert: !verified },
          { label: t("buyer.common.deliveryPoints"), value: data.addresses.length },
        ],
        action: verified ? { label: t("common.openDashboard"), to: "/buyer" } : { label: t("common.finishVerification"), to: "/buyer/company" },
      },
      pages: [
        { label: t("common.dashboard"), hint: t("buyer.navigation.tasksFiguresMoving"), to: "/buyer", end: true, icon: LayoutDashboard },
        // Until verified it has its own menu item, below.
        ...(verified ? [{ label: t("buyer.common.businessProfile"), hint: t("buyer.navigation.companyCheckedCoordinator"), to: "/buyer/company", icon: Building2 }] : []),
        { label: t("buyer.common.deliveryPoints"), hint: t("buyer.navigation.whereReceiveGoods"), to: "/buyer/delivery-points", icon: Warehouse },
      ],
    },
    {
      label: t("common.market"),
      icon: Sprout,
      summary: {
        stats: [
          { label: t("common.lotsOnOffer"), value: onMarket },
          { label: t("buyer.navigation.pricePoints"), value: data.prices.length },
        ],
        action: { label: t("buyer.navigation.browseTheMarket"), to: "/buyer/market" },
      },
      pages: [
        { label: t("common.supplyLots"), hint: t("buyer.navigation.verifiedSuppliersLotsOffer"), to: "/buyer/market", icon: Package },
        { label: t("buyer.navigation.priceBoard"), hint: t("buyer.navigation.clearingPricesMatchingSessions"), to: "/buyer/prices", icon: ChartLine },
      ],
    },
    {
      label: t("buyer.navigation.trading"),
      icon: Megaphone,
      summary: {
        stats: [
          { label: t("buyer.navigation.openOrders"), value: openOrders },
          { label: t("buyer.navigation.liveDemands"), value: openDemands },
        ],
        action: { label: t("buyer.navigation.newBuyOrder"), to: "/buyer/orders/new" },
      },
      pages: [
        { label: t("common.buyOrders"), hint: t("buyer.navigation.buyMarketPriceMatchedSession"), to: "/buyer/orders", icon: ListOrdered, count: pending.matches.length },
        { label: t("common.demands"), hint: t("buyer.navigation.askSuppliersOffersPickBest"), to: "/buyer/demands", icon: Megaphone, count: pending.toEvaluate.length + pending.counters.length + pending.declinedAwards.length },
        { label: t("common.auctions"), hint: t("buyer.navigation.bidSuppliersLot"), to: "/buyer/auctions", icon: Gavel, count: pending.auctionResults.length },
      ],
    },
    {
      label: t("common.transactions"),
      icon: ShoppingBasket,
      summary: {
        stats: [
          { label: t("common.inProgress"), value: inProgress },
          { label: t("common.allTrades"), value: data.transactions.length },
        ],
        action: { label: t("common.seeTransactions"), to: "/buyer/transactions" },
      },
      pages: [
        { label: t("common.allTransactions"), hint: t("common.confirmedTradesTermsPayment"), to: "/buyer/transactions", icon: Handshake },
        { label: t("common.termSheets"), hint: t("buyer.navigation.termsAgreedEachSupplier"), to: "/buyer/term-sheets", icon: FileSignature },
        { label: t("common.contracts"), hint: t("common.contractsConfirmAmendments"), to: "/buyer/contracts", icon: FileText },
      ],
    },
  ];

  // Until verified, the way to verification stays in sight.
  if (!verified) nav.push({ label: t("common.verification"), to: "/buyer/company", icon: ShieldCheck, dot: true });

  return (
    <AreaShell
      area="buyer"
      audience="BUYER"
      roleLabel={t("common.buyer")}
      nav={nav}
      menu={[
        { label: t("buyer.common.businessProfile"), to: "/buyer/company", icon: Building2 },
        { label: t("buyer.navigation.warehouses"), to: "/buyer/delivery-points", icon: Warehouse },
      ]}
      notices={data.notices}
      onDismiss={dismissNotice}
      self={SELF}
    >
      {children}
    </AreaShell>
  );
}
