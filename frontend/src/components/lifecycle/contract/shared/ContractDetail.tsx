// BUY-09 and SUP-11: the contract made from the agreed terms, both confirmations and its amendments.
import { Check, CircleX, Clock, MessageSquare, Printer } from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { ConfirmDialog, ReasonDialog } from "@/components/farmora/dialogs";
import { Notice, SectionCard } from "@/components/farmora/display";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { contractApi, type Amendment, type ContractParty, type ContractView } from "@/lib/contract/api";
import { formatIsoDate, vnd } from "@/lib/contract/labels";
import { deliveryWindow, schedule } from "@/lib/contract/termFields";
import type { PartySide } from "@/lib/contract/types";
import { formatDateTime } from "@/lib/format";
import { t } from "@/i18n";
import { Amendments } from "./Amendments";
import { ContractPaper } from "./ContractPaper";
import { SIDES } from "./sides";
import { TermsView } from "./TermsView";

const OPEN = ["PENDING_REVIEW", "PENDING_SIGNING", "PARTIALLY_SIGNED"];

function Signing({ party, mine }: { party: ContractParty; mine: boolean }) {
  const Icon = party.signing === "SIGNED" ? Check : party.signing === "REJECTED" ? CircleX : Clock;
  return (
    <li className="flex gap-2">
      <Icon aria-hidden className={party.signing === "SIGNED" ? "mt-0.5 size-4 shrink-0 text-success" : party.signing === "REJECTED" ? "mt-0.5 size-4 shrink-0 text-destructive" : "mt-0.5 size-4 shrink-0 text-muted-foreground"} />
      <div>
        <p className="font-medium">
          {party.name}
          {mine && ` (${t("contract.amendments.you")})`}
        </p>
        <p className="text-sm text-muted-foreground">
          {party.signing === "SIGNED" && party.signedAt
            ? t("contract.detail.confirmedAt", { time: formatDateTime(party.signedAt) })
            : party.signing === "REJECTED"
              ? t("contract.detail.turnedDown")
              : t("contract.detail.notConfirmed")}
        </p>
      </div>
    </li>
  );
}

function print(code: string) {
  const title = document.title;
  // The browser offers the title as the file name of the PDF.
  document.title = t("contract.detail.fileName", { code });
  window.addEventListener("afterprint", () => (document.title = title), { once: true });
  window.print();
}

type Props = {
  side: PartySide;
  code: string;
  contract: ContractView;
  amendments: Amendment[];
  onChanged: () => void;
  onMessage: () => void;
};

export function ContractDetail({ side, code, contract, amendments, onChanged, onMessage }: Props) {
  const [tab, setTab] = useState("document");
  const [busy, setBusy] = useState(false);
  const view = SIDES[side];
  const mine = contract.parties.find((party) => party.role === side)!;
  const other = contract.parties.find((party) => party.role === view.otherSide)!;
  const open = OPEN.includes(contract.status);
  const active = contract.status === "ACTIVE";
  const status = contract.status === "PENDING_SIGNING" ? "PENDING_REVIEW" : contract.status;
  const deal = contract.transaction;

  const answer = async (action: Promise<ContractView>, done: (next: ContractView) => string) => {
    setBusy(true);
    try {
      toast.success(done(await action));
    } catch (problem) {
      toast.error(problem instanceof Error ? problem.message : t("controls.loadFailed"));
    } finally {
      setBusy(false);
      onChanged();
    }
  };

  const confirm = (label: string) => (
    <ConfirmDialog
      trigger={<Button disabled={busy}>{label}</Button>}
      title={t("contract.detail.confirmTitle")}
      description={t("contract.detail.confirmHint")}
      confirmLabel={t("contract.detail.confirm")}
      facts={[
        [t("common.totalValue"), vnd(deal.totalAmount)],
        [t("common.window"), deliveryWindow(contract.terms)],
        [t("common.instalments"), <span className="whitespace-pre-line">{schedule(contract.terms)}</span>],
        [t("contract.expiryDate"), formatIsoDate(contract.expiryDate)],
      ]}
      onConfirm={() => void answer(contractApi.confirm(code), (next) => (next.status === "ACTIVE" ? t("contract.detail.nowActive") : view.confirmed))}
    />
  );

  return (
    <>
      <PageHeader
        title={t("contract.detail.title", { code: contract.code })}
        crumbs={[
          { label: t("common.contracts"), to: `/${view.area}/contracts` },
          { label: code, to: `/${view.area}/transactions/${code}` },
        ]}
        badge={<StatusBadge group={view.states} code={status} />}
        description={t("contract.detail.description", { code, version: contract.termSheetVersion })}
        actions={
          <Button variant="outline" onClick={() => print(contract.code)}>
            <Printer /> {t("contract.detail.print")}
          </Button>
        }
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Tabs value={tab} onValueChange={setTab} className="min-w-0">
          <TabsList>
            <TabsTrigger value="document">{t("contract.detail.document")}</TabsTrigger>
            <TabsTrigger value="terms">{t("contract.detail.terms")}</TabsTrigger>
            <TabsTrigger value="amendments">{t("contract.detail.amendments", { count: amendments.length })}</TabsTrigger>
          </TabsList>
          <TabsContent value="document" className="pt-2">
            <div className="max-h-[75vh] overflow-auto rounded-xl border bg-muted p-2 sm:p-4" tabIndex={0} role="region" aria-label={t("contract.detail.document")}>
              <div className="shadow-sm">
                <ContractPaper code={code} contract={contract} amendments={amendments} />
              </div>
            </div>
          </TabsContent>
          <TabsContent value="terms" className="pt-2">
            <TermsView terms={contract.terms} />
          </TabsContent>
          <TabsContent value="amendments" className="pt-2">
            <Amendments side={side} code={code} active={active} items={amendments} onChanged={onChanged} />
          </TabsContent>
        </Tabs>

        <div className="flex flex-col gap-4 max-lg:order-first">
          <SectionCard title={t("contract.detail.confirmations")} tone="leaf">
            <div className="flex flex-col gap-3">
              <ul className="flex flex-col gap-3">
                {contract.parties
                  .slice()
                  .sort((a) => (a.role === "SUPPLIER" ? -1 : 1))
                  .map((party) => (
                    <Signing key={party.role} party={party} mine={party === mine} />
                  ))}
              </ul>
              {open && contract.dueAt && (
                <p className="text-sm">
                  {t("contract.detail.dueBy", { time: formatDateTime(contract.dueAt) })}
                  {contract.overdue && <span className="ml-2 font-medium text-destructive">{t("common.overdue")}</span>}
                </p>
              )}
              {open && mine.signing === "PENDING" && (
                <>
                  <p className="text-sm text-muted-foreground">{view.confirmNote}</p>
                  {confirm(t("contract.detail.confirm"))}
                  <ReasonDialog
                    reader={view.rejectReader}
                    danger
                    trigger={
                      <Button variant="outline" disabled={busy}>
                        {t("contract.detail.reject")}
                      </Button>
                    }
                    title={t("contract.detail.rejectTitle")}
                    description={t("contract.detail.rejectHint")}
                    confirmLabel={t("contract.detail.reject")}
                    onConfirm={(reason) => void answer(contractApi.reject(code, reason), () => view.reasonSent)}
                  />
                </>
              )}
              {open && mine.signing === "REJECTED" && (
                <>
                  <Notice tone="warning" title={t("contract.detail.youRejected")} />
                  {confirm(t("contract.detail.confirmAgain"))}
                </>
              )}
              {open && mine.signing === "SIGNED" && <p className="text-sm text-muted-foreground">{view.waiting}</p>}
            </div>
          </SectionCard>
          {active && (
            <SectionCard title={view.contact} tone="soft">
              <div className="flex flex-col gap-2">
                <p className="font-medium">{other.name}</p>
                {other.phone && (
                  <a className="underline" href={`tel:${other.phone}`}>
                    {other.phone}
                  </a>
                )}
                {other.email && (
                  <a className="break-all underline" href={`mailto:${other.email}`}>
                    {other.email}
                  </a>
                )}
                <Button variant="outline" onClick={onMessage}>
                  <MessageSquare /> {view.message}
                </Button>
                <Button variant="outline" asChild>
                  <Link to={`/${view.area}/transactions/${code}`}>{t("contract.detail.openOrder")}</Link>
                </Button>
              </div>
            </SectionCard>
          )}
        </div>
      </div>

      {createPortal(
        <div className="contract-print">
          <style>{"@page { size: A4; margin: 18mm 15mm 18mm 20mm; }"}</style>
          <ContractPaper code={code} contract={contract} amendments={amendments} />
        </div>,
        document.body,
      )}
    </>
  );
}
