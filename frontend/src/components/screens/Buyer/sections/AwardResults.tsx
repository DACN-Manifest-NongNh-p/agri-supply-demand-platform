// After the award: what each chosen supplier answered, and the order a confirmation created.
import { Link } from "react-router-dom";
import { DataTable, type Column } from "@/components/farmora/data-table";
import { Countdown } from "@/components/farmora/progress-steps";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import type { AllocationView } from "@/lib/procurement/api";
import { formatDateTime } from "@/lib/format";
import { serverText, t } from "@/i18n";
import { PartyLink } from "@/components/parties/PartyLink";

export function AwardResults({ allocations }: { allocations: AllocationView[] }) {
  const columns: Column<AllocationView>[] = [
    { key: "supplier", header: t("common.supplier"), mobile: "title", cell: (row) => <PartyLink userId={row.supplierId} name={row.supplierName} /> },
    { key: "quantity", header: t("common.quantity"), measure: { kind: "weight", value: (row) => Number(row.quantity) } },
    { key: "price", header: t("buyer.demandDetail.unitPrice"), measure: { kind: "price", value: (row) => Number(row.price) } },
    { key: "status", header: t("common.status"), mobile: "corner", cell: (row) => <StatusBadge group="award" code={row.status} /> },
    {
      key: "answer",
      header: t("buyer.demandDetail.answer"),
      cell: (row) =>
        row.status === "PENDING_SUPPLIER_CONFIRMATION" ? <Countdown until={Date.parse(row.deadline)} />
        : row.status === "DECLINED" ? <span className="text-destructive">{serverText(row.declineReason) ?? "—"}</span>
        : row.respondedAt ? formatDateTime(row.respondedAt) : "—",
    },
    {
      key: "action",
      header: t("buyer.demands.action"),
      mobile: "action",
      align: "right",
      cell: (row) =>
        row.transactionCode && (
          <Button variant="outline" size="sm" asChild>
            <Link to={`/buyer/transactions/${row.transactionCode}`}>{t("buyer.demandDetail.openOrder", { code: row.transactionCode })}</Link>
          </Button>
        ),
    },
  ];
  return <DataTable bare caption={t("buyer.demandDetail.results")} columns={columns} rows={allocations} rowKey={(row) => row.id} />;
}
