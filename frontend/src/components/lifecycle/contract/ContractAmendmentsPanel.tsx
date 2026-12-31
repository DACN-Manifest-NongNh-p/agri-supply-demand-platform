// Contract Amendments tab with Propose Amendment modal popup (SRD04-F06).
import { useState } from "react";
import { Lock, Plus } from "lucide-react";
import { Field, Pill } from "@/components/screens/Buyer/ui/parts";
import { formatDateTime } from "@/components/screens/Buyer/model/time";
import { AMENDMENT_STATUS_LABEL, AMENDMENT_STATUS_TONE } from "@/lib/contract/labels";
import type { Contract, PartySide } from "@/lib/contract/types";
import { answerAmendment, cancelAmendment, proposeAmendment } from "@/lib/fulfilmentStore";
import { ModalPopup } from "./ContractParts";
import { codeLabel, t } from "@/i18n";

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
          {isActive ? t("contract.activeContractsLockedChangesRequireApproved") : t("contract.amendmentsOpenOnceContractActive")}
        </span>
        {isActive && !pending && (
          <button type="button" className="ph-btn ph-btn--primary" onClick={() => setOpenModal(true)}>
            <Plus size={14} aria-hidden="true" /> {t("contract.proposeAmendment")}
          </button>
        )}
      </div>

      {contract.amendments.length === 0 ? (
        <p className="ph-empty">{t("contract.noAmendmentsRecorded")}</p>
      ) : (
        <ul className="lc-items" style={{ marginTop: 0 }}>
          {[...contract.amendments].reverse().map((a) => {
            const canRespond = a.status === "PENDING_APPROVAL" && a.proposedBy !== side;
            const canCancel = a.status === "PENDING_APPROVAL" && a.proposedBy === side;
            return (
              <li key={a.amendmentId}>
                <div className="ct-history-list__head">
                  <strong>
                    {a.amendmentCode} · {a.proposedBy === side ? t("common.you") : codeLabel(a.proposedBy)}
                  </strong>
                  <Pill tone={AMENDMENT_STATUS_TONE[a.status]}>{AMENDMENT_STATUS_LABEL[a.status]}</Pill>
                </div>
                <p>{a.description}</p>
                {a.documentName && <small className="lc-block">{t("contract.attachmentDocumentName", { documentName: a.documentName })}</small>}
                <small className="lc-block">
                  {formatDateTime(a.createdAt)}
                  {a.approvedAt ? t("contract.approvedApprovedAt", { approvedAt: formatDateTime(a.approvedAt) }) : ""}
                  {a.responseNote ? ` · ${a.responseNote}` : ""}
                </small>
                {(canRespond || canCancel) && (
                  <div className="bf-actions" style={{ marginTop: 8 }}>
                    {canRespond && (
                      <>
                        <button type="button" className="ph-btn" onClick={() => onAskReject(a.amendmentId, a.description)}>
                          {t("common.reject")}
                        </button>
                        <button
                          type="button"
                          className="ph-btn ph-btn--primary"
                          onClick={() => {
                            const err = answerAmendment(code, a.amendmentId, side, true);
                            if (err) setError(err);
                          }}
                        >
                          {t("contract.approve")}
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
                        {t("common.withdraw")}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <ModalPopup open={openModal} title={t("contract.proposeContractAmendment")} onClose={() => { setOpenModal(false); setError(null); }}>
        <form className="lc-form" onSubmit={handlePropose}>
          <Field label={t("contract.descriptionReason")} required error={error ?? undefined} wide>
            <textarea
              rows={3}
              value={description}
              placeholder={t("contract.eGExtendDeliveryWindow2")}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
          <Field label={t("contract.attachmentFilenameOptional")} wide>
            <input value={documentName} placeholder={t("contract.eGAddendum01Pdf")} onChange={(e) => setDocumentName(e.target.value)} />
          </Field>
          <div className="bf-actions">
            <button type="button" className="ph-btn" onClick={() => { setOpenModal(false); setError(null); }}>
              {t("common.cancel")}
            </button>
            <button type="submit" className="ph-btn ph-btn--primary">
              {t("common.submitProposal")}
            </button>
          </div>
        </form>
      </ModalPopup>
    </div>
  );
}
