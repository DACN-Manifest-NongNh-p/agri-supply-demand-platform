// SUP-04: one season plan — what it says, its lots, and closing or cancelling it.
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { CellPair, DataTable, type Column } from "@/components/farmora/data-table";
import { ConfirmDialog } from "@/components/farmora/dialogs";
import { DetailList, ListSkeleton, LoadError, Notice } from "@/components/farmora/display";
import { RecordSheet } from "@/components/farmora/record-sheet";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { formatCalendarDate, formatNumber } from "@/lib/format";
import { planApi } from "@/lib/supply/api";
import { cropName, SEASON_LABEL } from "@/lib/supply/labels";
import type { Plan, PlanLotSummary } from "@/lib/supply/types";
import { useUnits } from "@/lib/units";
import { toProblem, useResource } from "@/lib/verification/api";
import { dataLabel, serverText, t } from "@/i18n";
import { inKg, planStage } from "./lotFacts";

export function PlanSheet({ id, onChanged, onClose }: { id: string; onChanged: () => void; onClose: () => void }) {
  const loaded = useResource(() => planApi.get(id), [id]);
  const units = useUnits();
  const plan = loaded.data;

  const act = async (run: () => Promise<Plan>, done: string, refused?: string) => {
    try {
      loaded.replace(await run());
      toast.success(done);
      onChanged();
    } catch (error) {
      const { message } = toProblem(error);
      toast.error(message, { description: error instanceof ApiError && error.status === 409 ? refused : undefined });
    }
  };

  const columns: Column<PlanLotSummary>[] = [
    { key: "lot", header: t("common.lot"), mobile: "title", cell: (lot) => <CellPair main={lot.lotCode} sub={lot.lotName ?? ""} /> },
    { key: "quantity", header: t("common.quantity"), align: "right", cell: (lot) => <span className="tabular">{units.text("weight", inKg(lot.totalQuantity, lot.quantityUnit))}</span> },
    { key: "status", header: t("common.status"), mobile: "corner", cell: (lot) => <StatusBadge group="lot" code={lot.status} /> },
  ];
  // Only a plan whose lots are all drafts or cancelled can be cancelled; otherwise it is closed.
  const cancellable = !!plan && plan.lots.every((lot) => lot.status === "DRAFT" || lot.status === "CANCELLED");

  return (
    <RecordSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={plan ? dataLabel(plan.varietyName) : t("supplier.plans.title")}
      description={plan ? `${plan.planCode} · ${cropName(plan.productName, plan.productNameVi)}` : t("common.loading")}
      badge={plan && <StatusBadge group="plan" code={planStage(plan)} />}
      footer={
        plan?.status === "ACTIVE" && (
          <div className="flex w-full flex-wrap justify-end gap-2 max-sm:*:flex-1">
            {cancellable && (
              <ConfirmDialog
                trigger={<Button variant="destructive">{t("supplier.planDetail.cancelPlan")}</Button>}
                title={t("supplier.plans.cancelTitle")}
                description={t("supplier.plans.cancelEffect")}
                confirmLabel={t("supplier.planDetail.cancelPlan")}
                danger
                onConfirm={() => void act(() => planApi.cancel(plan.id), t("supplier.plans.cancelled"), t("supplier.plans.closeInstead"))}
              />
            )}
            <ConfirmDialog
              trigger={<Button variant="outline">{t("supplier.planDetail.closePlan")}</Button>}
              title={t("supplier.plans.closeTitle")}
              description={t("supplier.planDetail.closeWhenSeasonOverNoNew")}
              confirmLabel={t("supplier.planDetail.closePlan")}
              onConfirm={() => void act(() => planApi.close(plan.id), t("supplier.plans.closedDone"))}
            />
            <Button asChild variant="outline">
              <Link to={`/supplier/plans/${plan.id}/edit`}>{t("common.edit")}</Link>
            </Button>
            {plan.usable && (
              <Button asChild>
                <Link to={`/supplier/lots/new?plan=${plan.id}`}>{t("supplier.plans.createLot")}</Link>
              </Button>
            )}
          </div>
        )
      }
    >
      {!plan ? (
        loaded.error ? <LoadError onRetry={() => void loaded.reload()} /> : <ListSkeleton />
      ) : (
        <>
          {plan.status === "ACTIVE" && !plan.usable && <Notice tone="warning" title={serverText(plan.unusableReason) ?? ""}>{t("supplier.planDetail.noNewLotsUntilResolvedExisting")}</Notice>}
          <DetailList
            items={[
              [t("common.productionArea"), `${plan.area.areaName} (${plan.area.areaCode})`],
              [t("supplier.planForm.cropAndVariety"), `${cropName(plan.productName, plan.productNameVi)} – ${dataLabel(plan.varietyName)}`],
              [t("common.season"), `${SEASON_LABEL[plan.season]} ${plan.productionYear}`],
              [t("supplier.planForm.harvestDate"), formatCalendarDate(plan.harvestStart)],
              [t("supplier.planForm.hectares"), `${formatNumber(plan.cultivationAreaHa)} ha`],
              [t("supplier.common.expectedYield"), units.text("weight", inKg(plan.expectedQuantity, plan.quantityUnit))],
            ]}
          />
          <section className="flex flex-col gap-3">
            <h3 className="font-semibold">{t("supplier.planDetail.lotsFromThisPlan")}</h3>
            {plan.lots.length === 0 ? (
              <p className="text-muted-foreground">{t("supplier.plans.noLots")}</p>
            ) : (
              <DataTable caption={t("supplier.planDetail.lotsFromThisPlan")} columns={columns} rows={plan.lots} rowKey={(lot) => lot.id} rowHref={(lot) => `/supplier/lots/${lot.id}`} />
            )}
          </section>
        </>
      )}
    </RecordSheet>
  );
}
