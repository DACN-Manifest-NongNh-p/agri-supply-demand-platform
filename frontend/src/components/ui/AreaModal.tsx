// The base of every dialog and drawer: keeps focus inside, closes on Escape, gives focus back to what opened it.
// Put a React Aria <Dialog> inside. The assistant's panel stays usable next to it (data-react-aria-top-layer there).
import type { ReactNode } from "react";
import { Modal, ModalOverlay } from "react-aria-components";
import { AreaPortal } from "./AreaPortal";
import "./area-modal.css";

type Props = {
  open: boolean;
  onClose: () => void;
  /** Centred, or a full-height drawer on the right. */
  placement?: "center" | "side";
  /** Whether a click on the dimmed page closes it. */
  dismissable?: boolean;
  /** Class of the dimmed page, for its colour. */
  overlayClassName: string;
  className: string;
  children: ReactNode;
};

export function AreaModal({ open, onClose, placement = "center", dismissable = true, overlayClassName, className, children }: Props) {
  return (
    <AreaPortal>
      <ModalOverlay className={`ui-overlay ui-overlay--${placement} ${overlayClassName}`} isOpen={open} isDismissable={dismissable} onOpenChange={(next) => !next && onClose()}>
        <Modal className={className}>{children}</Modal>
      </ModalOverlay>
    </AreaPortal>
  );
}
