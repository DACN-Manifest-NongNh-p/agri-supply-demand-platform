// "Xét duyệt": one result for the whole profile. Only a request for more information and a rejection need words.
import { useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { toast } from "sonner";
import { Notice } from "@/components/farmora/display";
import { FormField } from "@/components/farmora/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { coordinatorApi, useAction } from "@/lib/verification/api";
import { DOCUMENT_LABEL } from "@/lib/verification/labels";
import type { Decision, ProfileDetail } from "@/lib/verification/types";
import { t } from "@/i18n";

const RESULTS: { value: Decision; label: string }[] = [
  { value: "VERIFIED", label: t("coordinator.review.approve") },
  { value: "NEEDS_ADDITIONAL_INFORMATION", label: t("coordinator.review.askForMore") },
  { value: "REJECTED", label: t("common.reject") },
];

export function DecisionDialog({ detail, onDecided }: { detail: ProfileDetail; onDecided: (next: ProfileDetail) => void }) {
  const { id, name, ownerName } = detail.profile;
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<Decision | "">("");
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const { busy, problem, setProblem, run } = useAction();
  const explains = result !== "" && result !== "VERIFIED";
  const noteError = tried && !note.trim() ? t("coordinator.review.noteNeeded") : problem?.fields.note;
  const missing = Object.keys(problem?.fields ?? {}).flatMap((key) => (key.startsWith("documents.") ? [DOCUMENT_LABEL[key.slice(10)] ?? key.slice(10)] : []));

  const toggle = (next: boolean) => {
    setOpen(next);
    setResult("");
    setNote("");
    setTried(false);
    setProblem(null);
  };
  const send = async () => {
    setTried(true);
    if (!result || (explains && !note.trim())) return;
    const next = await run("decide", () => coordinatorApi.decide(id, result, explains ? note.trim() : null));
    if (!next) return;
    toggle(false);
    toast.success(t("coordinator.review.resultSent"));
    onDecided(next);
  };

  return (
    <Dialog open={open} onOpenChange={toggle}>
      <DialogTrigger asChild>
        <Button>
          <ClipboardCheck /> {t("coordinator.review.decide")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form
          noValidate
          className="contents"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("coordinator.review.decideTitle")}</DialogTitle>
            <DialogDescription className="text-base">
              {name}, {ownerName}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <FormField label={t("coordinator.review.result")}>
              {(control) => (
                <Select
                  value={result}
                  onValueChange={(value) => {
                    setResult(value as Decision);
                    setTried(false);
                    setProblem(null);
                  }}
                >
                  <SelectTrigger {...control} className="w-full">
                    <SelectValue placeholder={t("coordinator.review.chooseResult")} />
                  </SelectTrigger>
                  <SelectContent>
                    {RESULTS.map(({ value, label }) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            {explains && (
              <FormField label={t("coordinator.review.note")} hint={t("coordinator.review.noteHint")} error={noteError}>
                {(control) => <Textarea {...control} rows={4} maxLength={4000} value={note} onChange={(event) => setNote(event.target.value)} />}
              </FormField>
            )}
            {problem && !problem.fields.note && (
              <Notice tone="danger" title={problem.message}>
                {missing.length > 0 && <p>{missing.join(", ")}</p>}
              </Notice>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={!!busy} onClick={() => toggle(false)}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" disabled={!result || !!busy}>
              {t("coordinator.review.sendResult")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
