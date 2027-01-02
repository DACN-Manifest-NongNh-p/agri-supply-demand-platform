// A supplier's or buyer's name: hovering shows a short card, clicking opens their public profile (USR-02).
import type { MouseEvent, ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import { UserHoverCard } from "./UserHoverCard";

const AREAS = ["supplier", "buyer", "coordinator", "admin"];

export function PartyLink({ userId, name, children, className }: { userId?: string | null; name: string; children?: ReactNode; className?: string }) {
  const area = useLocation().pathname.split("/")[1];
  // Without an account id, or outside a signed-in area, the name is only text.
  if (!userId || !AREAS.includes(area)) return <span className={className}>{children ?? name}</span>;
  const to = `/${area}/users/${userId}`;
  return (
    <UserHoverCard userId={userId} to={to}>
      <Link
        to={to}
        // Above the link that covers a whole table row, so the name opens the person and not the row.
        className={cn("relative z-10 rounded-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/60", className)}
        onClick={(event: MouseEvent) => event.stopPropagation()}
      >
        {children ?? name}
      </Link>
    </UserHoverCard>
  );
}

/** A sentence that already names the partner, with that name made into their link. */
export function NameInText({ text, name, userId }: { text: string; name: string; userId?: string | null }) {
  const at = name ? text.indexOf(name) : -1;
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <PartyLink userId={userId} name={name} />
      {text.slice(at + name.length)}
    </>
  );
}
