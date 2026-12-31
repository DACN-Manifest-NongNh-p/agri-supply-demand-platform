// Every result both sides confirmed is a transaction (FR-B3-08). From here it goes through term sheet
// and contract (B4), transportation (B5), tracking (B6), acceptance (B7) and settlement and payment
// (B8), shown by the shared lifecycle.
import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Handshake } from "lucide-react";
import { ensureFulfilment, nextStep, presetFor, useFulfilment, useFulfilmentState } from "@/lib/fulfilmentStore";
import { TransactionLifecycle } from "@/components/lifecycle/TransactionLifecycle";
import { TransactionHeader } from "@/components/lifecycle/contract/TransactionHeader";
import { Facts, PageHead, Pill } from "../Buyer/ui/parts";
import { kg, perKg, vnd } from "../Buyer/ui/format";
import { MECHANISM_LABEL, TRANSACTION_LABEL } from "../Buyer/model/catalog";
import { formatDateTime } from "../Buyer/model/time";
import { TRANSACTION_TONE } from "../Buyer/ui/tones";
import { SELF, useSupplierData } from "./model/store";
import type { SupplierTransaction } from "./model/types";
import { useTxStatus } from "./labels";
import { dataLabel, t } from "@/i18n";

const open = (tx: SupplierTransaction) =>
  ensureFulfilment({ code: tx.code, mechanism: tx.mechanism, buyer: tx.buyer, supplier: SELF, lotCode: tx.lotCode, crop: tx.crop, variety: tx.variety, quantity: tx.quantity, price: tx.price, deliveryTerms: tx.deliveryTerms, createdAt: tx.createdAt }, "SUPPLIER", presetFor(tx.status));

const sourcePath = (tx: SupplierTransaction) => (tx.mechanism === "BUYER_LED_PROCUREMENT" ? `/supplier/demands/${tx.sourceParent}` : tx.mechanism === "SUPPLIER_LED_AUCTION" ? `/supplier/auctions/${tx.sourceParent}` : "/supplier/sell-orders?tab=results");

export function TransactionsPage() {
  const data = useSupplierData();
  const { records } = useFulfilmentState();
  const status = useTxStatus();
  useEffect(() => data.transactions.forEach(open), [data.transactions]);
  const rows = [...data.transactions].sort((a, b) => b.createdAt - a.createdAt);
  return (
    <main className="ph-main bf-page">
      <PageHead
        icon={Handshake}
        title={t("common.confirmedTrades")}
        summary={t("supplier.transactions.inProgress", { rows: rows.filter((tx) => status(tx) !== "COMPLETED").length })}
        help={t("supplier.transactions.eachConfirmedResultBecomesTransactionComplete")}
      />
      <section className="ph-card bo-panel">
        {rows.length === 0 ? (
          <p className="ph-empty">{t("supplier.transactions.noTransactionsYet")}</p>
        ) : (
          <div className="ph-table-scroll">
            <table className="at-table">
              <thead>
                <tr>
                  <th>{t("common.trade")}</th>
                  <th>{t("common.buyer")}</th>
                  <th className="at-num">{t("common.value")}</th>
                  <th>{t("common.status")}</th>
                  <th>{t("common.next")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((tx) => {
                  const record = records[tx.code];
                  const step = record ? nextStep(record) : null;
                  return (
                    <tr key={tx.code}>
                      <td>
                        <Link to={`/supplier/transactions/${tx.code}`} className="at-product">
                          <strong>
                            {tx.code} · {kg(tx.quantity)} {dataLabel(tx.crop).toLowerCase()}
                          </strong>
                          <span>
                            {dataLabel(tx.variety)} · {perKg(tx.price)} · {MECHANISM_LABEL[tx.mechanism]}
                          </span>
                        </Link>
                      </td>
                      <td className="at-plain">{tx.buyer}</td>
                      <td className="at-num">{vnd(tx.total)}</td>
                      <td>
                        <Pill tone={TRANSACTION_TONE[status(tx)]}>{TRANSACTION_LABEL[status(tx)]}</Pill>
                      </td>
                      <td className="at-plain">{step && (step.who === "SUPPLIER" ? <strong>{step.text}</strong> : step.text)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

export function TransactionDetailPage() {
  const { code } = useParams();
  const data = useSupplierData();
  const status = useTxStatus();
  const record = useFulfilment(code);
  const tx = data.transactions.find((item) => item.code === code);
  useEffect(() => {
    if (tx) open(tx);
  }, [tx]);
  if (!tx) {
    return (
      <main className="ph-main">
        <Link to="/supplier/transactions" className="ph-back">
          <ArrowLeft size={16} /> {t("common.transactions")}
        </Link>
        <p className="ph-empty">{t("common.transaction")} {code} {t("common.wasNotFound")}</p>
      </main>
    );
  }
  return (
    <main className="ph-main bf-page">
      {record ? (
        <TransactionHeader
          record={record}
          side="SUPPLIER"
          active="overview"
          summary={t("supplier.transactions.toVia", { buyer: tx.buyer, mechanism: MECHANISM_LABEL[tx.mechanism].toLowerCase(), total: vnd(tx.total) })}
        />
      ) : (
        <>
          <Link to="/supplier/transactions" className="ph-back">
            <ArrowLeft size={16} /> {t("common.transactions")}
          </Link>
          <PageHead
            eyebrow={t("common.transactionCode", { code: tx.code })}
            title={`${kg(tx.quantity)} ${dataLabel(tx.crop).toLowerCase()} · ${dataLabel(tx.variety)}`}
            summary={t("supplier.transactions.toVia", { buyer: tx.buyer, mechanism: MECHANISM_LABEL[tx.mechanism].toLowerCase(), total: vnd(tx.total) })}
            actions={<Pill tone={TRANSACTION_TONE[status(tx)]}>{TRANSACTION_LABEL[status(tx)]}</Pill>}
          />
        </>
      )}
      <div className="bf-columns">
        <div className="bf-col-main">
          <TransactionLifecycle code={tx.code} side="SUPPLIER" />
        </div>
        <aside className="bf-col-side">
          <section className="ph-card bf-sticky">
            <h2>{t("common.whereItCameFrom")}</h2>
            <Facts
              items={[
                [t("common.mechanism"), MECHANISM_LABEL[tx.mechanism]],
                [t("supplier.transactions.source"), tx.sourceRef],
                [t("common.from"), <Link key="s" to={sourcePath(tx)}>{tx.sourceParent}</Link>],
                [t("common.supplyLot"), <Link key="l" to={`/supplier/lots/${tx.lotCode}`}>{tx.lotCode}</Link>],
                [t("common.quantity"), kg(tx.quantity)],
                [t("common.price"), perKg(tx.price)],
                [t("common.delivery"), tx.deliveryTerms],
                [t("common.created"), formatDateTime(tx.createdAt)],
              ]}
            />
          </section>
        </aside>
      </div>
    </main>
  );
}
