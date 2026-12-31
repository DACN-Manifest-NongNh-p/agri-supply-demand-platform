// B3.1.6 negotiation on one selected proposal: rounds of new price/quantity/terms; terms change only
// when the other side accepts (BR-B3.1-12). Every round is kept (FR-B3.1-30).
import { useState } from "react";
import { NEGOTIATION_LABEL } from "../model/catalog";
import { answerCounter, counterSupplier, proposeTerms, withdrawTerms } from "../model/store";
import { formatDateTime } from "../model/time";
import type { Proposal } from "../model/types";
import type { Errors } from "../model/validation";
import { Field, FormError, Pill } from "../ui/parts";
import { kg, perKg } from "../ui/format";
import { t } from "@/i18n";

function TermsForm({ proposal, label, onSubmit }: { proposal: Proposal; label: string; onSubmit: (input: { price?: number; quantity?: number; terms?: string; note?: string }) => Promise<Errors | null> }) {
  const [price, setPrice] = useState("");
  const [quantity, setQuantity] = useState("");
  const [terms, setTerms] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  return (
    <form
      className="bf-terms-form"
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit({ price: price ? Number(price) : undefined, quantity: quantity ? Number(quantity) : undefined, terms: terms.trim() || undefined, note: note.trim() || undefined }).then((result) => {
          if (result) setErrors(result);
          else {
            setErrors({});
            setPrice("");
            setQuantity("");
            setTerms("");
            setNote("");
          }
        });
      }}
    >
      <div className="bf-grid bf-grid--3">
        <Field label={t("buyer.negotiation.newPriceVndKg")} error={errors.price} hint={t("buyer.negotiation.nowPrice", { price: perKg(proposal.agreed.price) })}>
          <input type="number" min={1} step={100} value={price} onChange={(event) => setPrice(event.target.value)} />
        </Field>
        <Field label={t("buyer.negotiation.newQuantityKg")} error={errors.quantity} hint={t("buyer.negotiation.nowQuantity", { quantity: kg(proposal.agreed.quantity) })}>
          <input type="number" min={1} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </Field>
        <Field label={t("common.otherTerms")}>
          <input value={terms} placeholder={t("buyer.negotiation.deliveryDatePacking")} onChange={(event) => setTerms(event.target.value)} />
        </Field>
        <Field label={t("buyer.negotiation.noteToTheSupplier")} wide>
          <input value={note} onChange={(event) => setNote(event.target.value)} />
        </Field>
      </div>
      <FormError errors={errors} />
      <button type="submit" className="ph-btn">
        {label}
      </button>
    </form>
  );
}

export function Negotiation({ proposal, canNegotiate }: { proposal: Proposal; canNegotiate: boolean }) {
  const pending = proposal.negotiations.find((round) => round.status === "PENDING");
  const [errors, setErrors] = useState<Errors>({});
  const [countering, setCountering] = useState(false);

  return (
    <div className="bf-negotiation">
      <h4>{t("common.negotiation")}</h4>
      {proposal.negotiations.length === 0 ? (
        <p className="ph-muted">{t("buyer.negotiation.noRoundsYetProposalsOwnTerms")}</p>
      ) : (
        <ol className="bf-rounds">
          {proposal.negotiations.map((round) => (
            <li key={round.round} className={round.by === "BUYER" ? "is-buyer" : "is-supplier"}>
              <span className="bf-code">
                {t("buyer.negotiation.roundSupplierAt", { round: round.round, supplier: round.by === "BUYER" ? t("common.you") : proposal.supplier, at: formatDateTime(round.at) })}
              </span>
              <span>
                {[round.price && perKg(round.price), round.quantity && kg(round.quantity), round.terms].filter(Boolean).join(" · ")}
                {round.note && <em> “{round.note}”</em>}
              </span>
              <Pill tone={round.status === "ACCEPTED" ? "good" : round.status === "PENDING" ? "warn" : "muted"}>{NEGOTIATION_LABEL[round.status]}</Pill>
            </li>
          ))}
        </ol>
      )}

      <FormError errors={errors} />
      {canNegotiate && pending?.by === "BUYER" && (
        <p className="bf-actions">
          <span className="ph-muted">{t("buyer.negotiation.waitingAwardCannotIncludeProposalUntil", { supplier: proposal.supplier })}</span>
          <button type="button" className="ph-btn" onClick={() => void withdrawTerms(proposal.code).then((result) => setErrors(result.ok ? {} : result.errors))}>
            {t("buyer.negotiation.withdrawOffer")}
          </button>
        </p>
      )}
      {canNegotiate && pending?.by === "SUPPLIER" && (
        <>
          <p className="bf-actions">
            <span className="ph-muted">{t("buyer.negotiation.proposedNewTermsAcceptRejectOriginal", { supplier: proposal.supplier })}</span>
            <button type="button" className="ph-btn" onClick={() => setCountering(true)}>
              {t("buyer.common.counter")}
            </button>
            <button
              type="button"
              className="ph-btn"
              onClick={() => void answerCounter(proposal.code, "REJECT").then((result) => setErrors(result.ok ? {} : result.errors))}
            >
              {t("common.reject")}
            </button>
            <button
              type="button"
              className="ph-btn ph-btn--primary"
              onClick={() => void answerCounter(proposal.code, "ACCEPT").then((result) => setErrors(result.ok ? {} : result.errors))}
            >
              {t("common.accept")}
            </button>
          </p>
          {countering && (
            <TermsForm
              proposal={proposal}
              label={t("buyer.negotiation.sendCounter")}
              onSubmit={async (input) => {
                const result = await counterSupplier(proposal.code, input);
                if (result.ok) setCountering(false);
                return result.ok ? null : result.errors;
              }}
            />
          )}
        </>
      )}
      {canNegotiate && !pending && (
        <TermsForm
          proposal={proposal}
          label={t("buyer.negotiation.proposeNewTerms")}
          onSubmit={async (input) => {
            const result = await proposeTerms(proposal.code, input);
            return result.ok ? null : result.errors;
          }}
        />
      )}
    </div>
  );
}
