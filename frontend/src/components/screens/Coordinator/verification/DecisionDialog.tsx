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
import { ApiError } from "@/lib/api";
import { coordinatorApi, useAction } from "@/lib/verification/api";
import { DOCUMENT_LABEL } from "@/lib/verification/labels";
import type { Decision, ProfileDetail } from "@/lib/verification/types";
import { t, translated } from "@/i18n";

const RESULTS: { value: Decision; label: string }[] = translated(() => [
  { value: "VERIFIED", label: t("coordinator.review.approve") },
  { value: "NEEDS_ADDITIONAL_INFORMATION", label: t("coordinator.review.askForMore") },
  { value: "REJECTED", label: t("common.reject") },
]);

type Props = {
  detail: ProfileDetail;
  onDecided: (next: ProfileDetail) => void;
  /** Someone else decided while this dialog was open: the page has to load the profile again. */
  onTaken: () => void;
};

export function DecisionDialog({ detail, onDecided, onTaken }: Props) {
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
    const next = await run("decide", () =>
      coordinatorApi.decide(id, result, explains ? note.trim() : null).catch((error: unknown) => {
        if (!(error instanceof ApiError) || error.status !== 409) throw error;
        toggle(false);
        toast.error(error.message);
        onTaken();
        return undefined;
      }),
    );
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
            {/* Not in the design to the eye; a screen reader still hears whose profile this is. */}
            <DialogDescription className="sr-only">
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
              <FormField label={t("coordinator.review.note")} error={noteError}>
                {(control) => (
                  <Textarea {...control} className="min-h-40" placeholder={t("coordinator.review.noteHint")} maxLength={4000} value={note} onChange={(event) => setNote(event.target.value)} />
                )}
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
