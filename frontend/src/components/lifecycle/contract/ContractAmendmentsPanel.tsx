// Contract Amendments tab with Propose Amendment modal popup (SRD04-F06).
import { useState } from "react";
import { Lock, Plus } from "lucide-react";
import { Field, Pill } from "@/components/screens/Buyer/ui/parts";
import { formatDateTime } from "@/components/screens/Buyer/model/time";
import { AMENDMENT_STATUS_LABEL, AMENDMENT_STATUS_TONE } from "@/lib/contract/labels";
import type { Contract, PartySide } from "@/lib/contract/types";
import { answerAmendment, cancelAmendment, proposeAmendment } from "@/lib/fulfilmentStore";
import { ModalPopup } from "./ContractParts";

type Props = {
  code: string;
  contract: Contract;
  side: PartySide;
  onAskReject: (amendmentId: string, description: string) => void;
};

export function ContractAmendmentsPanel({ code, contract, side, onAskReject }: Props) {
  const [openModal, setOpenModal] = useState(false);
  const [description, setDescription] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [error, setError] = useState<string | null>(null);

  const pending = contract.amendments.find((a) => a.status === "PENDING_APPROVAL");
  const isActive = contract.status === "ACTIVE";

  const handlePropose = (event: React.FormEvent) => {
    event.preventDefault();
    const err = proposeAmendment(code, side, description, documentName);
    if (err) {
      setError(err);
    } else {
      setError(null);
      setDescription("");
      setDocumentName("");
      setOpenModal(false);
    }
  };

  return (
    <div className="ct-section-stack">
      <div className="ct-group__head" style={{ marginBottom: 0 }}>
        <span className="ph-muted" style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: "0.86rem" }}>
          <Lock size={13} aria-hidden="true" />
          {isActive ? "Active contracts are locked; changes require an approved amendment." : "Amendments open once the contract is active."}
        </span>
        {isActive && !pending && (
          <button type="button" className="ph-btn ph-btn--primary" onClick={() => setOpenModal(true)}>
            <Plus size={14} aria-hidden="true" /> Propose amendment
          </button>
        )}
      </div>

      {contract.amendments.length === 0 ? (
        <p className="ph-empty">No amendments recorded.</p>
      ) : (
        <ul className="lc-items" style={{ marginTop: 0 }}>
          {[...contract.amendments].reverse().map((a) => {
            const canRespond = a.status === "PENDING_APPROVAL" && a.proposedBy !== side;
            const canCancel = a.status === "PENDING_APPROVAL" && a.proposedBy === side;
            return (
              <li key={a.amendmentId}>
                <div className="ct-history-list__head">
                  <strong>
                    {a.amendmentCode} · {a.proposedBy === side ? "You" : a.proposedBy.toLowerCase()}
                  </strong>
                  <Pill tone={AMENDMENT_STATUS_TONE[a.status]}>{AMENDMENT_STATUS_LABEL[a.status]}</Pill>
                </div>
                <p>{a.description}</p>
                {a.documentName && <small className="lc-block">Attachment: {a.documentName}</small>}
                <small className="lc-block">
                  {formatDateTime(a.createdAt)}
                  {a.approvedAt ? ` · Approved ${formatDateTime(a.approvedAt)}` : ""}
                  {a.responseNote ? ` · ${a.responseNote}` : ""}
                </small>
                {(canRespond || canCancel) && (
                  <div className="bf-actions" style={{ marginTop: 8 }}>
                    {canRespond && (
                      <>
                        <button type="button" className="ph-btn" onClick={() => onAskReject(a.amendmentId, a.description)}>
                          Reject
                        </button>
                        <button
                          type="button"
                          className="ph-btn ph-btn--primary"
                          onClick={() => {
                            const err = answerAmendment(code, a.amendmentId, side, true);
                            if (err) setError(err);
                          }}
                        >
                          Approve
                        </button>
                      </>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        className="ph-link-btn"
                        onClick={() => {
                          const err = cancelAmendment(code, a.amendmentId, side);
                          if (err) setError(err);
                        }}
                      >
                        Withdraw
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ModalPopup open={openModal} title="Propose contract amendment" onClose={() => { setOpenModal(false); setError(null); }}>
        <form className="lc-form" onSubmit={handlePropose}>
          <Field label="Description & reason" required error={error ?? undefined} wide>
            <textarea
              rows={3}
              value={description}
              placeholder="e.g. Extend delivery window by 2 days due to weather"
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field label="Attachment filename (optional)" wide>
            <input value={documentName} placeholder="e.g. addendum-01.pdf" onChange={(e) => setDocumentName(e.target.value)} />
          </Field>
          <div className="bf-actions">
            <button type="button" className="ph-btn" onClick={() => { setOpenModal(false); setError(null); }}>
              Cancel
            </button>
            <button type="submit" className="ph-btn ph-btn--primary">
              Submit proposal
            </button>
          </div>
        </form>
      </ModalPopup>
    </div>
  );
}
