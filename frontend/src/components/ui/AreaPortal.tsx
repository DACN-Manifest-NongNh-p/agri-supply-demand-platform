// React Aria renders dialogs and pop-ups at the end of <body>. The workspace colours (--ph-*) and scene styles are set
// on the area's root element, so pop-ups are placed inside that element instead.
import { useState, type ReactNode } from "react";
import { UNSAFE_PortalProvider } from "react-aria";

export function AreaPortal({ children }: { children: ReactNode }) {
  // Set once this place is in the page: a dialog the address opens (?party=…) renders before its area is.
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <span ref={setAnchor} hidden />
      {anchor && <UNSAFE_PortalProvider getContainer={() => anchor.closest<HTMLElement>(".producer-home") ?? document.body}>{children}</UNSAFE_PortalProvider>}
    </>
  );
}
