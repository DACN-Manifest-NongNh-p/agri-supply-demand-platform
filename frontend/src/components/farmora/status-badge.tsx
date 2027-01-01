import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { statusOf, TONE_CLASS, TONE_ICON, type StatusGroup, type Tone } from "@/lib/status";
import { cn } from "@/lib/utils";

/** A coloured label with an icon and words. */
export function ToneBadge({ tone, icon, children, className }: { tone: Tone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  const Icon = icon ?? TONE_ICON[tone];
  return (
    <Badge className={cn(TONE_CLASS[tone], className)}>
      <Icon aria-hidden />
      {children}
    </Badge>
  );
}

/** A state from the shared list: <StatusBadge group="verification" code="VERIFIED" /> */
export function StatusBadge({ group, code }: { group: StatusGroup; code: string }) {
  const { label, tone, icon } = statusOf(group, code);
  return (
    <ToneBadge tone={tone} icon={icon}>
      {label}
    </ToneBadge>
  );
}
