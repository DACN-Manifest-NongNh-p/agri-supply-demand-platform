// BUY-09 and SUP-11: one address per order. It holds the terms until they are agreed, then the contract.
import { useEffect } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { EmptyState, ListSkeleton, LoadError } from "@/components/farmora/display";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { contractApi, termSheetApi } from "@/lib/contract/api";
import type { PartySide } from "@/lib/contract/types";
import { raiseContractIssue } from "@/lib/fulfilmentStore";
import { openConversation } from "@/lib/messageStore";
import { tradeApi } from "@/lib/trade/api";
import { syncTrade } from "@/lib/trade/sync";
import { useResource } from "@/lib/verification/api";
import { t } from "@/i18n";
import { TermsReview } from "../buyer/TermsReview";
import { TermsEditor } from "../supplier/TermsEditor";
import { ContractDetail } from "./ContractDetail";
import { SIDES } from "./sides";

const orNull = <T,>(request: Promise<T>) => request.catch((error) => (error instanceof ApiError && error.status === 404 ? null : Promise.reject(error)));

async function load(code: string) {
  const sheet = await orNull(termSheetApi.get(code));
  if (!sheet) return null;
  const [trade, versions, contract] = await Promise.all([tradeApi.get(code), termSheetApi.versions(code), orNull(contractApi.get(code))]);
  const amendments = contract ? await contractApi.amendments(code) : [];
  return { code, trade, sheet, versions, contract, amendments };
}

export function ContractPage({ side }: { side: PartySide }) {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const view = SIDES[side];
  const resource = useResource(() => load(code), [code]);
  const data = resource.data?.code === code ? resource.data : null;
  const trade = data?.trade;

  useEffect(() => {
    if (trade) syncTrade(trade, side);
  }, [trade, side]);

  const reload = () => void resource.reload();

  if (!data) {
    return (
      <main className="ph-main pt-6">
        {resource.error ? (
          <LoadError onRetry={reload} />
        ) : resource.loading ? (
          <ListSkeleton />
        ) : (
          <EmptyState
            title={t("buyer.transactions.notFound")}
            description={t("buyer.transactions.notFoundHint", { code })}
            action={
              <Button variant="outline" asChild>
                <Link to={`/${view.area}/contracts`}>{t("common.contracts")}</Link>
              </Button>
            }
          />
        )}
      </main>
    );
  }

  const message = () => {
    const other = side === "BUYER" ? data.trade.supplierName : data.trade.buyerName;
    const conversation = openConversation(other, view.self, { kind: "transaction", id: code, label: code });
    navigate(`/${view.area}/messages?c=${conversation}`);
  };
  const askCoordinator = (reason: string) => {
    const problem = raiseContractIssue(code, side, reason);
    if (problem) toast.error(problem);
    else toast.success(t("buyer.transactions.helpSent"));
  };

  return (
    <main className="ph-main pb-8">
      {data.contract ? (
        <ContractDetail side={side} code={code} contract={data.contract} amendments={data.amendments} onChanged={reload} onMessage={message} />
      ) : side === "BUYER" ? (
        <TermsReview code={code} partnerId={data.trade.summary.counterpartId} sheet={data.sheet} versions={data.versions} onChanged={reload} onAskCoordinator={askCoordinator} />
      ) : (
        <TermsEditor code={code} partnerId={data.trade.summary.counterpartId} sheet={data.sheet} versions={data.versions} onChanged={reload} onAskCoordinator={askCoordinator} />
      )}
    </main>
  );
}

/** Older addresses of the term sheet and contract pages lead to the one page of the order. */
export function ToContract({ side }: { side: PartySide }) {
  const { code } = useParams();
  const { area } = SIDES[side];
  return <Navigate to={code ? `/${area}/contracts/${code}` : `/${area}/contracts`} replace />;
}
