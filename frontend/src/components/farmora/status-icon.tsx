// A state as a small coloured icon, for narrow table columns; the words show on hover or focus and are read by screen readers.
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { statusOf, TONE_CLASS, TONE_ICON, type StatusGroup } from "@/lib/status";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

export function StatusIcon({ group, code, overdue }: { group: StatusGroup; code: string; overdue?: boolean }) {
  const status = statusOf(group, code);
  const tone = overdue ? "danger" : status.tone;
  const Icon = status.icon ?? TONE_ICON[status.tone];
  const label = overdue ? t("buyer.transactions.stageOverdue", { stage: status.label }) : status.label;
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger type="button" aria-label={label} className={cn("relative inline-grid size-8 cursor-help place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50", TONE_CLASS[tone])}>
          <Icon aria-hidden className="size-4" />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
