// The two labels that say who the buyer is dealing with: the seller was checked, and the growing place was checked
// or only declared. Words and colour together; the meaning shows on hover or keyboard focus.
import { MapPinCheck, MapPinOff, ShieldCheck, type LucideIcon } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { Tone } from "@/lib/status";
import { t } from "@/i18n";
import { ToneBadge } from "./status-badge";

function Label({ tone, icon, label, note }: { tone: Tone; icon: LucideIcon; label: string; note: string }) {
  return (
    <TooltipProvider>
      <Tooltip>
        {/* Above a stretched card link, so that the meaning can be read without opening the card. */}
        <TooltipTrigger type="button" className="relative z-10 inline-flex cursor-help rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <ToneBadge tone={tone} icon={icon}>{label}</ToneBadge>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">{note}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

export const IdentityBadge = () => <Label tone="success" icon={ShieldCheck} label={t("landing.trustLabels.identity")} note={t("buyer.supplyMarket.identityNote")} />;

export const OriginBadge = ({ checked }: { checked: boolean }) =>
  checked ? (
    <Label tone="success" icon={MapPinCheck} label={t("landing.trustLabels.origin")} note={t("buyer.supplyMarket.originCheckedNote")} />
  ) : (
    <Label tone="neutral" icon={MapPinOff} label={t("supplier.verification.originDeclared")} note={t("buyer.supplyMarket.originDeclaredNote")} />
  );
