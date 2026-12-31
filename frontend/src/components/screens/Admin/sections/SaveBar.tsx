import { Check } from "lucide-react";
import { t } from "@/i18n";

type Props = {
  dirty: boolean;
  saving: boolean;
  /** Why the last save failed, or why saving is not possible. */
  error?: string;
  onSave: () => void;
  onDiscard: () => void;
  /** True for a moment after a successful save (see useJustSaved). */
  justSaved: boolean;
};

/** Bottom bar for pages edited as a draft: unsaved changes, Discard, Save. */
export function SaveBar({ dirty, saving, error, onSave, onDiscard, justSaved }: Props) {
  if (!dirty && !justSaved && !error) return null;

  return (
    <div className={dirty || error ? "lg-savebar" : "lg-savebar is-saved"} role="status">
      {dirty || error ? (
        <>
          <span>
            {dirty ? t("admin.saveBar.youHaveUnsavedChanges") : t("admin.saveBar.notSaved")}
            {error && <span className="lg-savebar-error"> · {error}</span>}
          </span>
          {dirty && (
            <button type="button" className="ph-btn" onClick={onDiscard} disabled={saving}>
              {t("admin.saveBar.discard")}
            </button>
          )}
          <button type="button" className="ph-btn ph-btn--primary" onClick={onSave} disabled={saving || !dirty}>
            {saving ? t("common.saving") : t("common.saveChanges")}
          </button>
        </>
      ) : (
        <span className="lg-savebar-ok">
          <Check size={16} aria-hidden="true" /> {t("admin.saveBar.savedEveryoneSeesChangeNextVisit")}
        </span>
      )}
    </div>
  );
}
