// BUY-09 and SUP-11: changes to a contract in force, each approved or rejected by the other side.
import { useState } from "react";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/farmora/data-table";
import { ConfirmDialog, ReasonDialog } from "@/components/farmora/dialogs";
import { EmptyState } from "@/components/farmora/display";
import { FormField } from "@/components/farmora/form";
import { StatusBadge } from "@/components/farmora/status-badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { contractApi, type Amendment } from "@/lib/contract/api";
import type { PartySide } from "@/lib/contract/types";
import { formatCalendarDate } from "@/lib/format";
import { t } from "@/i18n";
import { SIDES } from "./sides";

type Props = { side: PartySide; code: string; active: boolean; items: Amendment[]; onChanged: () => void };

function Propose({ code, hint, onChanged }: { code: string; hint: string; onChanged: () => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const send = async () => {
    if (text.trim().length < 5) return setError(t("controls.reasonTooShort"));
    setBusy(true);
    try {
      await contractApi.propose(code, text.trim());
      setOpen(false);
      toast.success(t("contract.amendments.sent"));
      onChanged();
    } catch (problem) {
      toast.error(problem instanceof Error ? problem.message : t("controls.loadFailed"));
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setText("");
        setError(undefined);
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">{t("contract.detail.proposeAmendment")}</Button>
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
            <DialogTitle>{t("contract.detail.proposeAmendment")}</DialogTitle>
            <DialogDescription className="text-base">{hint}</DialogDescription>
          </DialogHeader>
          <FormField label={t("contract.amendments.content")} error={error}>
            {(control) => <Textarea {...control} rows={4} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} />}
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              {t("common.back")}
            </Button>
            <Button type="submit" data-agent-confirm disabled={busy}>
              {t("contract.amendments.send")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function Amendments({ side, code, active, items, onChanged }: Props) {
  const view = SIDES[side];
  const run = async (action: Promise<unknown>, done: string) => {
    try {
      await action;
      toast.success(done);
    } catch (problem) {
      toast.error(problem instanceof Error ? problem.message : t("controls.loadFailed"));
    }
    onChanged();
  };
  const pending = items.some((item) => item.status === "PENDING_APPROVAL");

  const columns: Column<Amendment>[] = [
    { key: "code", header: t("contract.amendments.code"), mobile: "title", cell: (row) => <span className="tabular whitespace-nowrap">{row.code}</span> },
    { key: "content", header: t("contract.amendments.content"), cell: (row) => <span className="block min-w-48 whitespace-normal">{row.description}</span> },
    { key: "by", header: t("contract.amendments.proposedBy"), cell: (row) => (row.proposedBy === side ? t("contract.amendments.you") : view.otherName) },
    { key: "date", header: t("contract.amendments.date"), cell: (row) => <span className="tabular">{formatCalendarDate(row.createdAt)}</span> },
    { key: "status", header: t("common.status"), mobile: "corner", cell: (row) => <StatusBadge group="amendment" code={row.status} /> },
    {
      key: "action",
      header: t("common.action"),
      mobile: "action",
      align: "right",
      cell: (row) =>
        row.status !== "PENDING_APPROVAL" ? null : row.proposedBy === side ? (
          <ConfirmDialog
            trigger={<Button size="sm" variant="outline">{t("contract.amendments.withdraw")}</Button>}
            title={t("contract.amendments.withdrawTitle")}
            description={row.description}
            confirmLabel={t("contract.amendments.withdraw")}
            onConfirm={() => void run(contractApi.withdraw(row.id), t("contract.amendments.withdrawn"))}
          />
        ) : (
          <div className="flex justify-end gap-2">
            <ReasonDialog
              reader={view.otherName}
              danger
              trigger={<Button size="sm" variant="outline">{t("contract.amendments.reject")}</Button>}
              title={t("contract.amendments.rejectTitle")}
              description={row.description}
              confirmLabel={t("contract.amendments.reject")}
              onConfirm={(reason) => void run(contractApi.turnDown(row.id, reason), t("contract.amendments.rejected"))}
            />
            <ConfirmDialog
              trigger={<Button size="sm">{t("contract.amendments.approve")}</Button>}
              title={t("contract.amendments.approveTitle")}
              description={row.description}
              confirmLabel={t("contract.amendments.approve")}
              onConfirm={() => void run(contractApi.approve(row.id), t("contract.amendments.approved"))}
            />
          </div>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      {active && !pending && (
        <div className="flex justify-end">
          <Propose code={code} hint={view.amendmentHint} onChanged={onChanged} />
        </div>
      )}
      {items.length === 0 ? (
        <EmptyState title={t("contract.amendments.none")} description={active ? t("contract.amendments.noneHint") : t("contract.amendments.afterActive")} />
      ) : (
        <DataTable caption={t("contract.amendments.title")} columns={columns} rows={items} rowKey={(row) => row.id} />
      )}
    </div>
  );
}
