// A panel that slides in from the right over a list, for the details of the row that was opened.
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import "./datagrid.css";

export function SideDrawer({ open, title, onClose, children }: { open: boolean; title: ReactNode; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="dg-drawer"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose();
      }}
    >
      <header className="dg-drawer-head">
        <strong>{title}</strong>
        <button type="button" className="ph-btn ph-btn--icon" aria-label="Close" onClick={onClose}>
          <X size={16} />
        </button>
      </header>
      <div className="dg-drawer-body">{open && children}</div>
    </dialog>
  );
}
