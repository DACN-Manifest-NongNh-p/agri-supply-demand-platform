// BUY-09, first half: the buyer reads the terms the seller sent, asks for changes or agrees.
import { LifeBuoy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog, ReasonDialog } from "@/components/farmora/dialogs";
import { DetailList, Notice } from "@/components/farmora/display";
import { FormField } from "@/components/farmora/form";
import { PageHeader } from "@/components/farmora/page-header";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { termSheetApi, type TermSheetView, type TermVersion } from "@/lib/contract/api";
import { kg, perKg, vnd } from "@/lib/contract/labels";
import { deliveryWindow, method, schedule, TERM_GROUPS, tolerance } from "@/lib/contract/termFields";
import { formatDateTime } from "@/lib/format";
import { dataLabel, t } from "@/i18n";
import { failed } from "../shared/sides";
import { TermsView } from "../shared/TermsView";
import { VersionList } from "../shared/VersionList";
import { PartyLink } from "@/components/parties/PartyLink";

type Props = {
  code: string;
  /** The other side's account, for the link on its name. */
  partnerId: string;
  sheet: TermSheetView;
  versions: TermVersion[];
  onChanged: () => void;
  onAskCoordinator: (reason: string) => void;
};

function RequestChange({ code, onChanged }: { code: string; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [sections, setSections] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (!comment.trim()) return setError(t("termSheet.review.commentRequired"));
    setBusy(true);
    try {
      const marks = TERM_GROUPS.filter((group) => sections.includes(group.key)).map((group) => `[${group.label}]`).join("");
      await termSheetApi.requestRevision(code, marks ? `${marks} ${comment.trim()}` : comment.trim());
      setOpen(false);
      toast.success(t("termSheet.review.changeSent"));
      onChanged();
    } catch (problem) {
      failed(problem, onChanged);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setSections([]);
        setComment("");
        setError(undefined);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">{t("termSheet.review.requestChange")}</Button>
      </DialogTrigger>
      <DialogContent>
        <form
          className="contents"
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("termSheet.review.requestChange")}</DialogTitle>
            <DialogDescription className="text-base">{t("termSheet.review.requestChangeHint")}</DialogDescription>
          </DialogHeader>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-medium">{t("termSheet.review.sections")}</legend>
            {TERM_GROUPS.map((group) => (
              <label key={group.key} className="flex cursor-pointer items-center gap-2">
                <Checkbox checked={sections.includes(group.key)} onCheckedChange={(on) => setSections(on === true ? [...sections, group.key] : sections.filter((item) => item !== group.key))} />
                {group.label}
              </label>
            ))}
          </fieldset>
          <FormField label={t("termSheet.review.comment")} error={error}>
            {(control) => <Textarea {...control} rows={4} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} />}
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("common.back")}
            </Button>
            <Button type="submit" data-agent-confirm disabled={busy}>
              {t("termSheet.review.sendRequest")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TermsReview({ code, partnerId, sheet, versions, onChanged, onAskCoordinator }: Props) {
  const [busy, setBusy] = useState(false);
  const mine = sheet.status === "PENDING_BUYER_REVIEW";
  const deal = sheet.transaction;
  const latest = versions.find((version) => version.versionNo === sheet.currentVersion);
  const previous = versions.find((version) => version.versionNo === sheet.currentVersion - 1);

  const agree = async () => {
    setBusy(true);
    try {
      await termSheetApi.confirm(code);
      toast.success(t("termSheet.review.agreed"));
      onChanged();
    } catch (problem) {
      failed(problem, onChanged);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title={t("termSheet.review.title", { code })}
        crumbs={[
          { label: t("common.contracts"), to: "/buyer/contracts" },
          { label: code, to: `/buyer/transactions/${code}` },
        ]}
        badge={<StatusBadge group="contract" code={sheet.status} />}
        description={sheet.terms ? t("termSheet.review.description", { version: sheet.currentVersion }) : t("termSheet.review.noVersionDescription")}
        actions={
          <ReasonDialog
            reader={t("buyer.transactions.coordinatorReader")}
            trigger={
              <Button variant="outline">
                <LifeBuoy /> {t("buyer.transactions.askCoordinator")}
              </Button>
            }
            title={t("buyer.transactions.askCoordinatorTitle")}
            description={t("buyer.transactions.askCoordinatorHint")}
            confirmLabel={t("common.sendRequest")}
            onConfirm={onAskCoordinator}
          />
        }
      />

      <div className="flex flex-col gap-4">
        {sheet.revisionRounds >= 2 && <Notice tone="warning" title={t("termSheet.review.manyRounds")} />}
        {!mine && (
          <Notice tone="info" title={t("termSheet.review.waitingSeller")}>
            {sheet.lastComment && t("termSheet.review.yourRequest", { comment: sheet.lastComment })}
          </Notice>
        )}

        <Card className="band ring-0">
          <CardContent>
            <h2 className="mb-3 font-semibold">{t("termSheet.review.lockedPart")}</h2>
            <DetailList
              columns={4}
              items={[
                [t("common.supplier"), <PartyLink userId={partnerId} name={deal.supplierName} />],
                [t("common.product"), `${dataLabel(deal.crop)} · ${dataLabel(deal.variety)}`],
                [t("common.supplyLot"), deal.lotCode],
                [t("common.quantity"), kg(deal.quantity)],
                [t("contract.unitPrice"), perKg(deal.agreedPrice)],
                [t("common.totalValue"), vnd(deal.totalAmount)],
                [t("termSheet.review.orderQuality"), deal.qualitySummary || "—"],
                [t("termSheet.review.orderDelivery"), deal.basicDeliveryTerms],
              ]}
            />
          </CardContent>
        </Card>

        {sheet.terms && <TermsView terms={sheet.terms} previous={mine ? previous?.terms : undefined} />}
        {latest?.changeReason && mine && sheet.currentVersion > 1 && <Notice tone="info" title={t("termSheet.review.sellerNote")}>{latest.changeReason}</Notice>}

        <VersionList versions={versions} side="BUYER" />
      </div>

      {mine && sheet.terms && (
        <div className="sticky bottom-[var(--bottom-menu,0px)] z-20 -mx-4 mt-4 flex flex-wrap items-center justify-between gap-3 border-t bg-card p-3 pr-20 sm:mx-0 sm:rounded-xl sm:border">
          <p className="text-sm text-muted-foreground">
            {sheet.dueAt && t("termSheet.review.dueBy", { time: formatDateTime(sheet.dueAt) })}
            {sheet.overdue && <span className="ml-2 font-medium text-destructive">{t("common.overdue")}</span>}
          </p>
          <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
            <RequestChange code={code} onChanged={onChanged} />
            <ConfirmDialog
              trigger={<Button disabled={busy}>{t("termSheet.review.approve")}</Button>}
              title={t("termSheet.review.approveTitle")}
              description={t("termSheet.review.approveHint")}
              confirmLabel={t("termSheet.review.approve")}
              facts={[
                [t("common.window"), deliveryWindow(sheet.terms)],
                [t("common.method"), method(sheet.terms)],
                [t("common.tolerance"), tolerance(sheet.terms)],
                [t("common.instalments"), <span className="whitespace-pre-line">{schedule(sheet.terms)}</span>],
              ]}
              onConfirm={() => void agree()}
            />
          </div>
        </div>
      )}
    </>
  );
}
