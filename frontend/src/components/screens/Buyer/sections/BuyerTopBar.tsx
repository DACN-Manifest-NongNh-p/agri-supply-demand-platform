// The buyer's areas of work (header) and their pages (sidebar), shown by WorkspaceShell in BuyerLayout.
import { Building2, ChartLine, FileSignature, FileText, Gavel, Handshake, House, LayoutDashboard, ListOrdered, MapPin, Megaphone, MessageSquare, Package, ShoppingCart, Store, UserRound } from "lucide-react";
import type { ShellSection } from "@/components/workspace/WorkspaceShell";

export const BUYER_SECTIONS: ShellSection[] = [
  {
    id: "overview",
    label: "Overview",
    icon: LayoutDashboard,
    description: "What needs you today",
    pages: [
      { label: "Home", to: "/buyer", end: true, icon: House },
      { label: "Messages", to: "/buyer/messages", icon: MessageSquare },
    ],
  },
  {
    id: "market",
    label: "Market",
    icon: Store,
    description: "Supply on offer and how prices move",
    pages: [
      { label: "Supply lots", to: "/buyer/market", icon: Package },
      { label: "Price board", to: "/buyer/prices", icon: ChartLine },
      { label: "Auctions", to: "/buyer/auctions", icon: Gavel },
    ],
  },
  {
    id: "purchasing",
    label: "Purchasing",
    icon: ShoppingCart,
    description: "Your demands and buy orders",
    pages: [
      { label: "Demands", to: "/buyer/demands", icon: Megaphone },
      { label: "Buy orders", to: "/buyer/orders", icon: ListOrdered },
    ],
  },
  {
    id: "transactions",
    label: "Transactions",
    icon: Handshake,
    description: "Confirmed trades, term sheets and contracts",
    pages: [
      { label: "All transactions", to: "/buyer/transactions", icon: Handshake },
      { label: "Term sheets", to: "/buyer/term-sheets", icon: FileSignature },
      { label: "Contracts", to: "/buyer/contracts", icon: FileText },
    ],
  },
  {
    id: "business",
    label: "Business",
    icon: Building2,
    description: "Your company, places and profile",
    pages: [
      { label: "Business profile", to: "/buyer/company", icon: Building2 },
      { label: "Delivery points", to: "/buyer/delivery-points", icon: MapPin },
      { label: "Profile", to: "/buyer/profile", icon: UserRound },
    ],
  },
];

export const BUYER_MENU = [{ label: "Business profile & verification", to: "/buyer/company", icon: Building2 }];
