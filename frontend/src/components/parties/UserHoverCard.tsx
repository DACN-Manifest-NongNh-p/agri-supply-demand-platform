// The short card shown over a partner's name. Touch screens have no hover, so there a tap follows the link.
import { useEffect, useRef, useState, type ReactElement } from "react";
import { ArrowRight, Lock, Phone, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { ToneBadge } from "@/components/farmora/status-badge";
import { Avatar } from "@/components/profile/Avatar";
import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { loadCard, peekCard, type UserCard } from "@/lib/profile/api";
import { dataLabel, t } from "@/i18n";
import { monthText, roleName, typeName } from "./partyLabels";

const OPEN_AFTER = 250;
const CLOSE_AFTER = 150;

export function UserHoverCard({ userId, to, children }: { userId: string; to: string; children: ReactElement }) {
  const [open, setOpen] = useState(false);
  const [card, setCard] = useState<UserCard | null>(() => peekCard(userId));
  const [failed, setFailed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const show = () => {
    setOpen(true);
    setFailed(false);
    loadCard(userId).then(setCard, () => setFailed(true));
  };
  const hoverless = () => window.matchMedia?.("(hover: none)").matches ?? false;
  const later = (next: boolean) => {
    clearTimeout(timer.current);
    if (hoverless()) return;
    timer.current = setTimeout(next ? show : () => setOpen(false), next ? OPEN_AFTER : CLOSE_AFTER);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <span
          className="inline-block max-w-full"
          onMouseEnter={() => later(true)}
          onMouseLeave={() => later(false)}
          onFocus={() => later(true)}
          onBlur={() => later(false)}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            clearTimeout(timer.current);
            setOpen(false);
          }}
        >
          {children}
        </span>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="z-101 w-80 p-4 text-left font-normal whitespace-normal"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onMouseEnter={() => later(true)}
        onMouseLeave={() => later(false)}
        // The card is drawn outside the row but its clicks still bubble to it in React.
        onClick={(event) => event.stopPropagation()}
      >
        {card ? (
          <Summary card={card} to={to} />
        ) : failed ? (
          <p className="text-sm text-muted-foreground">{t("publicProfile.cardFailed")}</p>
        ) : (
          <div role="status" aria-label={t("common.loading")} className="flex items-center gap-3">
            <Skeleton className="size-12 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

function Summary({ card, to }: { card: UserCard; to: string }) {
  const name = card.displayName ?? roleName(card);
  const where = [card.province && dataLabel(card.province), card.memberSince && t("publicProfile.memberSince", { month: monthText(card.memberSince) })].filter(Boolean).join(" · ");
  const activity = [
    card.role === "SUPPLIER" ? t("publicProfile.openLotsCount", { count: card.openLotCount }) : t("publicProfile.openDemandsCount", { count: card.openDemandCount }),
    t("publicProfile.confirmedCount", { count: card.confirmedTradeCount }),
  ].join(" · ");
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="flex items-center gap-3">
        <Avatar name={name} photo={card.avatarUrl} size={48} />
        <div className="min-w-0">
          <p className="truncate text-base font-semibold">{name}</p>
          <p className="text-muted-foreground">{[roleName(card), typeName(card)].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <div className="flex flex-col gap-1.5 border-t pt-3">
        <div className="flex flex-wrap gap-1.5">
          {card.identityVerified ? (
            <ToneBadge tone="success" icon={ShieldCheck}>
              {t("publicProfile.identityVerified")}
            </ToneBadge>
          ) : (
            <ToneBadge tone="neutral">{t("publicProfile.identityNotVerified")}</ToneBadge>
          )}
          {card.totalAreaCount > 0 && <ToneBadge tone={card.verifiedAreaCount > 0 ? "success" : "neutral"}>{t("publicProfile.areasChecked", { verified: card.verifiedAreaCount, total: card.totalAreaCount })}</ToneBadge>}
        </div>
        {where && <p>{where}</p>}
        {/* Counts of an unverified partner are not sent to other users. */}
        {(card.identityVerified || card.staffVisibleStatus) && <p className="tabular">{activity}</p>}
        {card.unlockedPhone ? (
          <p className="flex items-center gap-1.5">
            <Phone className="size-4 text-muted-foreground" /> <span className="tabular font-medium">{card.unlockedPhone}</span>
          </p>
        ) : (
          !card.contactUnlocked && (
            <p className="flex items-start gap-1.5 text-muted-foreground">
              <Lock className="mt-0.5 size-4 shrink-0" /> {t("publicProfile.contactOpensWithContract")}
            </p>
          )
        )}
      </div>
      <Button variant="outline" asChild className="w-full">
        <Link to={to}>
          {t("publicProfile.viewDetails")} <ArrowRight />
        </Link>
      </Button>
    </div>
  );
}
