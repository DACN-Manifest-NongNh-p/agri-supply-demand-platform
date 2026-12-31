// Dedicated Transaction Header shared across Overview, Term Sheet, and Contract pages.
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, FileSignature, FileText, LayoutList } from "lucide-react";
import { Pill } from "@/components/screens/Buyer/ui/parts";
import { TRANSACTION_LABEL } from "@/components/screens/Buyer/model/catalog";
import { TRANSACTION_TONE } from "@/components/screens/Buyer/ui/tones";
import { CONTRACT_STATUS_LABEL, kg, TERM_SHEET_STATUS_LABEL, vnd } from "@/lib/contract/labels";
import { transactionStatus, type Fulfilment, type Side } from "@/lib/fulfilmentStore";
import "./contract.css";
import { dataLabel, t } from "@/i18n";

export type TransactionNavTab = "overview" | "term-sheet" | "contract";

type Props = {
  record: Fulfilment;
  side: Side;
  active: TransactionNavTab;
  actions?: ReactNode;
  summary?: ReactNode;
};

export function TransactionHeader({ record, side, active, actions, summary }: Props) {
  const tx = record.tx;
  const area = side === "BUYER" ? "buyer" : "supplier";
  const listPath = `/${area}/transactions`;
  const txPath = `${listPath}/${tx.code}`;
  const termSheetPath = `/${area}/term-sheets/${tx.code}`;
  const contractPath = `/${area}/contracts/${tx.code}`;
  const txStatus = transactionStatus(record);

  return (
    <header className="tx-header">
      <div className="tx-header__top">
        <div className="tx-header__id">
          <div className="tx-header__crumb">
            <Link to={listPath}>
              <ArrowLeft size={14} aria-hidden="true" /> {t("common.transactions")}
            </Link>
            <span>/</span>
            <span>{tx.code}</span>
            <Pill tone={TRANSACTION_TONE[txStatus]}>{TRANSACTION_LABEL[txStatus]}</Pill>
          </div>
          <h1 className="tx-header__title">
            {kg(tx.quantity)} {dataLabel(tx.crop).toLowerCase()} · {dataLabel(tx.variety)}
          </h1>
          <p className="tx-header__sub">
            {summary ?? `${tx.supplier} → ${tx.buyer} · ${vnd(tx.quantity * tx.price)}`}
          </p>
        </div>

        {actions && <div className="ct-top-actions">{actions}</div>}
      </div>

      <nav className="tx-header__nav" aria-label={t("contract.transactionSections")}>
        <Link to={txPath} className={`tx-nav-link ${active === "overview" ? "tx-nav-link--active" : ""}`}>
          <LayoutList size={15} aria-hidden="true" />
          {t("common.overview")}
        </Link>
        <Link to={termSheetPath} className={`tx-nav-link ${active === "term-sheet" ? "tx-nav-link--active" : ""}`}>
          <FileSignature size={15} aria-hidden="true" />
          {t("common.termSheet")}
          <span className="tx-nav-link__badge">
            {record.termSheet.versionNumber > 0 ? t("common.vVersionNumber", { versionNumber: record.termSheet.versionNumber }) : TERM_SHEET_STATUS_LABEL[record.termSheet.status]}
          </span>
        </Link>
        <Link to={contractPath} className={`tx-nav-link ${active === "contract" ? "tx-nav-link--active" : ""}`}>
          <FileText size={15} aria-hidden="true" />
          {t("common.contract")}
          <span className="tx-nav-link__badge">
            {record.contract ? CONTRACT_STATUS_LABEL[record.contract.status] : t("contract.notGenerated")}
          </span>
        </Link>
      </nav>
    </header>
  );
}
