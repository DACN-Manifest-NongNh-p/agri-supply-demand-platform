// The proposals of one demand side by side, on the terms in force now. No score, no rank and no highlighted "best":
// the order received, until the buyer sorts. Where suppliers can be chosen, each row has a box.
import { useState } from "react";
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table";
import { OriginBadge } from "@/components/farmora/trust-labels";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ProposalView } from "@/lib/procurement/api";
import type { CatalogGrade } from "@/lib/supply/types";
import { DELIVERY_LABEL } from "@/lib/supply/labels";
import { dayOf, formatCalendarDate } from "@/lib/format";
import { t } from "@/i18n";
import { blockedReason, gradeName } from "../model/demandText";
import { PartyLink } from "@/components/parties/PartyLink";

type Props = {
  proposals: ProposalView[];
  grades: CatalogGrade[];
  product: string;
  /** Codes ticked; leave out where nothing can be chosen. */
  picked?: string[];
  onPick?: (code: string) => void;
  onOpen: (code: string) => void;
  /** Why a chosen proposal could not be awarded, by proposal code. */
  errors: Partial<Record<string, string>>;
};

const SORTS = {
  received: undefined,
  price: (a: ProposalView, b: ProposalView) => a.agreedPrice - b.agreedPrice,
  quantity: (a: ProposalView, b: ProposalView) => b.agreedQuantity - a.agreedQuantity,
  delivery: (a: ProposalView, b: ProposalView) => a.deliveryDate.localeCompare(b.deliveryDate),
};

export function ProposalTable({ proposals, grades, product, picked, onPick, onOpen, errors }: Props) {
  // A phone has no column headers to press, so the order is picked from a list there.
  const [sort, setSort] = useState<keyof typeof SORTS>("received");
  const rows = SORTS[sort] ? [...proposals].sort(SORTS[sort]) : proposals;

  const columns: Column<ProposalView>[] = [
    {
      key: "supplier",
      header: t("common.supplier"),
      mobile: "title",
      cell: (row) => {
        const blocked = picked && blockedReason(row);
        return (
          <div className="flex items-start gap-2.5">
            {picked && (
              <Checkbox className="mt-0.5" aria-label={t("buyer.demandDetail.choose", { supplier: row.supplierName })} checked={picked.includes(row.code)} disabled={!!blocked} onCheckedChange={() => onPick?.(row.code)} />
            )}
            <div>
              <CellPair main={<PartyLink userId={row.supplierId} name={row.supplierName} />} sub={row.lotGrade && gradeName(grades, product, row.lotGrade)} />
              {row.status !== "UNDER_REVIEW" && row.status !== "SUBMITTED" && <StatusBadge group="proposal" code={row.status} />}
              {blocked && <span className="block text-sm text-warning">{blocked}</span>}
              {errors[row.code] && <span role="alert" className="block text-sm text-destructive">{errors[row.code]}</span>}
            </div>
          </div>
        );
      },
    },
    { key: "origin", header: t("buyer.demandDetail.origin"), cell: (row) => <OriginBadge checked={row.originChecked} /> },
    {
      key: "price",
      header: t("buyer.demandDetail.unitPrice"),
      measure: { kind: "price", strong: true, value: (row) => Number(row.agreedPrice), note: (row, units) => (row.agreedPrice !== row.unitPrice ? { text: t("buyer.demandDetail.was", { value: units.number("price", Number(row.unitPrice)) }) } : undefined!) },
    },
    {
      key: "quantity",
      header: t("common.quantity"),
      measure: { kind: "weight", value: (row) => Number(row.agreedQuantity), note: (row, units) => (row.agreedQuantity !== row.quantity ? { text: t("buyer.demandDetail.was", { value: units.number("weight", Number(row.quantity)) }) } : undefined!) },
    },
    { key: "amount", header: t("buyer.demandDetail.amount"), measure: { kind: "money", value: (row) => Number(row.agreedQuantity) * Number(row.agreedPrice) } },
    { key: "date", header: t("buyer.demandDetail.deliveryDate"), sort: (row) => row.deliveryDate, cell: (row) => <CellPair plain main={formatCalendarDate(dayOf(row.deliveryDate))} sub={DELIVERY_LABEL[row.deliveryMethod]} /> },
    {
      key: "action",
      header: t("buyer.demands.action"),
      mobile: "action",
      align: "right",
      cell: (row) => (
        <Button variant="outline" size="sm" aria-label={t("buyer.demandDetail.viewProposal", { supplier: row.supplierName })} onClick={() => onOpen(row.code)}>
          {t("common.view")}
        </Button>
      ),
    },
  ];

  return (
    <>
      <div className="px-4 pb-3 md:hidden">
        <Select value={sort} onValueChange={(value) => setSort(value as keyof typeof SORTS)}>
          <SelectTrigger className="w-full" aria-label={t("buyer.demandDetail.sort")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper">
            <SelectItem value="received">{t("buyer.demandDetail.sortReceived")}</SelectItem>
            <SelectItem value="price">{t("buyer.demandDetail.sortPrice")}</SelectItem>
            <SelectItem value="quantity">{t("buyer.demandDetail.sortQuantity")}</SelectItem>
            <SelectItem value="delivery">{t("buyer.demandDetail.sortDelivery")}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <DataTable bare caption={t("buyer.demandDetail.proposals")} columns={columns} rows={rows} rowKey={(row) => row.code} rowClass={(row) => !!picked?.includes(row.code) && "bg-muted"} pageSize={50} />
    </>
  );
}
