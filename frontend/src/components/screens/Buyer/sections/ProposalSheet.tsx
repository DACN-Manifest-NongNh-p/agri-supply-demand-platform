// One proposal in a side sheet: the lot behind it, every negotiation round, and the buyer's next move. Terms change
// only when the other side accepts them, and one round waits for an answer at a time.
import { useState } from "react";
import { Link } from "react-router-dom";
import { DetailList } from "@/components/farmora/display";
import { FormField, NumberInput } from "@/components/farmora/form";
import { History } from "@/components/farmora/progress-steps";
import { RecordSheet } from "@/components/farmora/record-sheet";
import { StatusBadge } from "@/components/farmora/status-badge";
import { OriginBadge } from "@/components/farmora/trust-labels";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { dayOf, formatCalendarDate } from "@/lib/format";
import { errorsOf, type DemandDetail, type ProposalView, type RoundView, type TermsInput } from "@/lib/procurement/api";
import { buyerProcurementApi } from "@/lib/procurement/api";
import { statusOf } from "@/lib/status";
import { DELIVERY_LABEL, EVIDENCE_LABEL } from "@/lib/supply/labels";
import type { CatalogGrade, EvidenceType } from "@/lib/supply/types";
import { useUnits, type Units } from "@/lib/units";
import { serverText, t } from "@/i18n";
import { gradeName } from "../model/demandText";
import { PartyLink } from "@/components/parties/PartyLink";

type Props = {
  proposal: ProposalView;
  grades: CatalogGrade[];
  product: string;
  /** Terms can still be discussed: the buyer is choosing and the proposal is under review. */
  negotiable: boolean;
  onClose: () => void;
  /** Runs a call, reports it and reloads the demand; returns the error when it failed. */
  run: (call: () => Promise<DemandDetail>, done: string) => Promise<unknown>;
};

const termsText = (units: Units, price: number | null, quantity: number | null, terms: string | null) =>
  [price !== null && units.text("price", Number(price)), quantity !== null && units.text("weight", Number(quantity)), terms].filter(Boolean).join(" · ");

export function ProposalSheet({ proposal, grades, product, negotiable, onClose, run }: Props) {
  const units = useUnits();
  const pending = proposal.rounds.find((round) => round.status === "PENDING");
  const who = (round: RoundView) => (round.by === "BUYER" ? t("common.you") : proposal.supplierName);

  return (
    <RecordSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={proposal.supplierName}
      description={`${proposal.lotCode} · ${proposal.code}`}
      badge={<StatusBadge group="proposal" code={proposal.status} />}
    >
      <DetailList
        items={[
          [t("common.supplier"), <PartyLink key="supplier" userId={proposal.supplierId} name={proposal.supplierName} />],
          [t("common.supplyLot"), <Link key="lot" className="text-primary underline" to={`/buyer/market/${proposal.lotCode}`}>{proposal.lotCode}</Link>],
          [t("buyer.demandDetail.origin"), <OriginBadge key="origin" checked={proposal.originChecked} />],
          [t("buyer.demandForm.grade"), proposal.lotGrade ? gradeName(grades, product, proposal.lotGrade) : "—"],
          [t("buyer.demandDetail.deliveryDate"), formatCalendarDate(dayOf(proposal.deliveryDate))],
          [t("buyer.demandDetail.deliveryMethod"), DELIVERY_LABEL[proposal.deliveryMethod]],
          [t("common.quantity"), units.text("weight", Number(proposal.agreedQuantity))],
          [t("buyer.demandDetail.unitPrice"), units.text("price", Number(proposal.agreedPrice))],
          [t("buyer.demandDetail.amount"), units.text("money", Number(proposal.agreedQuantity) * Number(proposal.agreedPrice))],
        ]}
      />
      <DetailList
        columns={1}
        items={[
          [t("buyer.demandDetail.note"), [proposal.qualityDescription, proposal.agreedTerms].filter(Boolean).join(" · ") || "—"],
          [t("common.evidence"), proposal.evidence.map((item) => `${EVIDENCE_LABEL[item.type as EvidenceType] ?? item.type}: ${item.fileName}`).join(", ") || t("buyer.demandDetail.noFiles")],
        ]}
      />

      <section aria-labelledby="rounds-title" className="flex flex-col gap-3">
        <h3 id="rounds-title" className="text-lg font-semibold">{t("buyer.demandDetail.rounds")}</h3>
        {proposal.rounds.length === 0 ? (
          <p className="text-muted-foreground">{t("buyer.demandDetail.noRounds")}</p>
        ) : (
          <History
            items={proposal.rounds.map((round) => ({
              at: round.at,
              who: t("buyer.demandDetail.roundBy", { round: round.round, who: who(round) }),
              what: termsText(units, round.price, round.quantity, round.terms),
              note: [statusOf("round", round.status).label, round.note && `“${round.note}”`].filter(Boolean).join(" · "),
            }))}
          />
        )}
        {negotiable && <Negotiate key={pending?.round ?? "none"} proposal={proposal} pending={pending} run={run} />}
      </section>
    </RecordSheet>
  );
}

function Negotiate({ proposal, pending, run }: { proposal: ProposalView; pending?: RoundView; run: Props["run"] }) {
  const units = useUnits();
  const [writing, setWriting] = useState(false);
  const [busy, setBusy] = useState(false);
  const act = async (call: () => Promise<DemandDetail>, done: string) => {
    setBusy(true);
    await run(call, done);
    setBusy(false);
  };

  if (pending?.by === "BUYER") {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-muted-foreground">{t("buyer.demandDetail.waitingForSupplier")}</p>
        <Button variant="outline" className="self-start" disabled={busy} onClick={() => void act(() => buyerProcurementApi.withdrawTerms(proposal.code), t("buyer.demandDetail.termsWithdrawn"))}>
          {t("buyer.demandDetail.withdrawTerms")}
        </Button>
      </div>
    );
  }

  if (writing) return <TermsForm proposal={proposal} counter={!!pending} onCancel={() => setWriting(false)} run={run} />;

  if (!pending) {
    return (
      <Button variant="outline" className="self-start" onClick={() => setWriting(true)}>
        {t("buyer.demandDetail.proposeTerms")}
      </Button>
    );
  }

  const offered = (current: number, next: number | null, kind: "price" | "weight") => ({ current: units.text(kind, Number(current)), next: next === null ? units.text(kind, Number(current)) : units.text(kind, Number(next)), changed: next !== null && Number(next) !== Number(current) });
  const rows = [
    { label: t("buyer.demandDetail.unitPrice"), ...offered(proposal.agreedPrice, pending.price, "price") },
    { label: t("common.quantity"), ...offered(proposal.agreedQuantity, pending.quantity, "weight") },
    { label: t("buyer.demandDetail.otherTerms"), current: proposal.agreedTerms ?? "—", next: pending.terms ?? proposal.agreedTerms ?? "—", changed: !!pending.terms && pending.terms !== proposal.agreedTerms },
  ];
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead />
              <TableHead>{t("buyer.demandDetail.inForce")}</TableHead>
              <TableHead>{t("buyer.demandDetail.supplierAsks")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.label} className={row.changed ? "bg-warning-soft" : undefined}>
                <TableCell className="text-muted-foreground">{row.label}</TableCell>
                <TableCell className="tabular whitespace-normal">{row.current}</TableCell>
                <TableCell className="tabular font-medium whitespace-normal">{row.next}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-wrap justify-end gap-2 max-sm:*:flex-1">
        <Button variant="outline" disabled={busy} onClick={() => setWriting(true)}>
          {t("buyer.demandDetail.counter")}
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => void act(() => buyerProcurementApi.answerCounter(proposal.code, "REJECT"), t("buyer.demandDetail.termsRejected"))}>
          {t("common.reject")}
        </Button>
        <Button disabled={busy} data-agent-confirm onClick={() => void act(() => buyerProcurementApi.answerCounter(proposal.code, "ACCEPT"), t("buyer.demandDetail.termsAccepted"))}>
          {t("common.accept")}
        </Button>
      </div>
    </div>
  );
}

function TermsForm({ proposal, counter, onCancel, run }: { proposal: ProposalView; counter: boolean; onCancel: () => void; run: Props["run"] }) {
  const units = useUnits();
  const [price, setPrice] = useState<number | null>(null);
  const [quantity, setQuantity] = useState<number | null>(null);
  const [terms, setTerms] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const input: TermsInput = { price: price ?? undefined, quantity: quantity ?? undefined, terms: terms.trim() || undefined, note: note.trim() || undefined };
    if (!input.price && !input.quantity && !input.terms) return setErrors({ form: t("buyer.demandDetail.changeSomething") });
    setBusy(true);
    const failed = await run(() => (counter ? buyerProcurementApi.counter(proposal.code, input) : buyerProcurementApi.proposeTerms(proposal.code, input)), t("buyer.demandDetail.termsSent"));
    setBusy(false);
    if (!failed) return onCancel();
    const found = errorsOf(failed);
    setErrors({ price: serverText(found.price), quantity: serverText(found.quantity), form: serverText(found.form) });
  };

  return (
    <form className="flex flex-col gap-3" noValidate onSubmit={submit}>
      <FormField label={t("buyer.demandDetail.newPrice")} optional hint={t("buyer.demandDetail.now", { value: units.text("price", Number(proposal.agreedPrice)) })} error={errors.price}>
        {(control) => <NumberInput {...control} unit={t("common.dongPerKg")} value={price} onChange={setPrice} />}
      </FormField>
      <FormField label={t("buyer.demandDetail.newQuantity")} optional hint={t("buyer.demandDetail.now", { value: units.text("weight", Number(proposal.agreedQuantity)) })} error={errors.quantity}>
        {(control) => <NumberInput {...control} unit={t("common.kg")} value={quantity} onChange={setQuantity} />}
      </FormField>
      <FormField label={t("buyer.demandDetail.otherTerms")} optional>
        {(control) => <Textarea {...control} rows={2} value={terms} onChange={(event) => setTerms(event.target.value)} />}
      </FormField>
      <FormField label={t("buyer.demandDetail.noteToSupplier")} optional>
        {(control) => <Textarea {...control} rows={2} value={note} onChange={(event) => setNote(event.target.value)} />}
      </FormField>
      {errors.form && <p role="alert" className="text-destructive">{errors.form}</p>}
      <div className="flex justify-end gap-2 max-sm:*:flex-1">
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" disabled={busy}>
          {t("buyer.demandDetail.sendTerms")}
        </Button>
      </div>
    </form>
  );
}
