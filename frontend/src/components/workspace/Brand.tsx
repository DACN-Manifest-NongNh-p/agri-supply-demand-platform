import { Link } from "react-router-dom";
import { Logo } from "./Logo";

/** The logo as a link. In the menu bar pass compact; without it the logo stands on the page, such as in the footer. */
export function Brand({ to, label, compact }: { to: string; label: string; compact?: boolean }) {
  return (
    <Link to={to} aria-label={label} className="block w-fit shrink-0 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/60">
      <Logo compact={compact} onPage={compact === undefined} />
    </Link>
  );
}
