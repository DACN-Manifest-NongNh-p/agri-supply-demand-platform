// BUY-08: the buyer's confirmed orders. Each order comes from a demand, an auction or a matching session (FR-B3-08);
// Farmora records its stages and never takes or moves money.
import { useParams } from "react-router-dom";
import { OrderDetailView } from "@/components/lifecycle/orders/OrderDetailView";
import { OrderListView } from "@/components/lifecycle/orders/OrderListView";

export function TransactionsPage() {
  return <OrderListView side="BUYER" />;
}

export function TransactionDetailPage() {
  const { code = "" } = useParams();
  return <OrderDetailView side="BUYER" code={code} />;
}

export default TransactionsPage;
