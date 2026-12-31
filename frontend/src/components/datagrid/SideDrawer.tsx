// A panel that slides in from the right over a list, for the details of the row that was opened.
import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog, Heading } from "react-aria-components";
import { AreaModal } from "@/components/ui/AreaModal";
import "./datagrid.css";
import { t } from "@/i18n";

export function SideDrawer({ open, title, onClose, children }: { open: boolean; title: ReactNode; onClose: () => void; children: ReactNode }) {
  return (
    <AreaModal open={open} onClose={onClose} placement="side" overlayClassName="dg-overlay" className="dg-drawer">
      <Dialog className="dg-drawer-panel">
        <header className="dg-drawer-head">
          <Heading slot="title" className="dg-drawer-title">
            {title}
          </Heading>
          <button type="button" className="ph-btn ph-btn--icon" aria-label={t("common.close")} onClick={onClose}>
            <X size={16} />
          </button>
        </header>
        <div className="dg-drawer-body">{children}</div>
      </Dialog>
    </AreaModal>
  );
}
