// The last step of a demand: until when suppliers may send prices. What is published cannot be edited.
import { useState } from "react";
import { Link } from "react-router-dom";
import { DetailList } from "@/components/farmora/display";
import { DatePicker } from "@/components/farmora/date-picker";
import { FormField } from "@/components/farmora/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { dayOf, isoDay } from "@/lib/format";
import { t } from "@/i18n";
import { defaultDeadline } from "../model/demandText";
import { formatTime, todayIso, vnDate, vnInstant } from "../model/time";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** "8 tấn Xoài Cát Hòa Lộc" */
  goods: string;
  /** Warehouse and delivery period. */
  deliverTo: string;
  deliveryFrom: string;
  /** Returns what went wrong, or null once published. */
  onPublish: (deadline: string) => Promise<string | null>;
};

export function PublishDialog({ open, onOpenChange, ...props }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <PublishForm {...props} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function PublishForm({ goods, deliverTo, deliveryFrom, onPublish, onCancel }: Omit<Props, "open" | "onOpenChange"> & { onCancel: () => void }) {
  const [initial] = useState(() => defaultDeadline(deliveryFrom));
  const [day, setDay] = useState(() => vnDate(initial));
  const [time, setTime] = useState(() => formatTime(initial));
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const [hours, minutes] = time.split(":").map(Number);
    const at = day && time ? vnInstant(day, hours, minutes) : NaN;
    if (!Number.isFinite(at)) return setError(t("buyer.demandForm.setDeadline"));
    if (at <= Date.now()) return setError(t("buyer.demandForm.deadlinePassed"));
    if (at >= vnInstant(deliveryFrom, 0)) return setError(t("buyer.demandForm.deadlineBeforeDelivery"));
    setBusy(true);
    const failed = await onPublish(new Date(at).toISOString());
    if (failed) {
      setError(failed);
      setBusy(false);
    }
  };

  return (
    <form className="contents" noValidate onSubmit={submit}>
      <DialogHeader>
        <DialogTitle>{t("buyer.demandForm.publishQuestion")}</DialogTitle>
        <DialogDescription className="text-base">{t("buyer.demandForm.lockedAfterPublish")}</DialogDescription>
      </DialogHeader>
      <FormField label={t("buyer.demandForm.deadline")} error={error}>
        {(control) => (
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <DatePicker {...control} value={day ? dayOf(day) : undefined} onChange={(value) => { setDay(value ? isoDay(value) : ""); setError(undefined); }} disabled={{ before: dayOf(todayIso()), after: dayOf(deliveryFrom) }} />
            <Input type="time" aria-label={t("buyer.demandForm.deadlineTime")} className="w-32" value={time} onChange={(event) => { setTime(event.target.value); setError(undefined); }} />
          </div>
        )}
      </FormField>
      <div className="rounded-lg bg-muted p-3">
        <DetailList columns={1} items={[[t("buyer.demandDetail.goods"), goods], [t("buyer.common.deliverTo"), deliverTo]]} />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" data-agent-confirm disabled={busy}>
          {t("buyer.demandForm.publish")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Publishing needs a verified buyer; the draft is already saved when this opens. */
export function VerifyFirstDialog({ open, closeLabel, onClose }: { open: boolean; closeLabel: string; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("buyer.demandForm.verifyFirst")}</DialogTitle>
          <DialogDescription className="text-base">{t("buyer.demandForm.verifyFirstHint")}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {closeLabel}
          </Button>
          <Button asChild>
            <Link to="/buyer/company">{t("common.finishVerification")}</Link>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
