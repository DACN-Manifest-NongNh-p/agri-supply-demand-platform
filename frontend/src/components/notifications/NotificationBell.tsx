import { useState } from "react";
import { Bell, CheckCheck, Info, OctagonAlert, TriangleAlert, X, type LucideIcon } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { t } from "@/i18n";

/** One notification: what is wrong, one line of facts, and where to fix it (none for a plain message). */
export type Notice = {
  id: string;
  tone: "urgent" | "warning" | "info";
  title: string;
  detail: string;
  link?: { label: string; to: string };
};

type Props = {
  items: Notice[];
  /** Also tell the caller, so it can remember the dismissal; the bell hides it either way. */
  onDismiss?: (id: string) => void;
};

const LOOK: Record<Notice["tone"], { icon: LucideIcon; className: string }> = {
  urgent: { icon: OctagonAlert, className: "text-destructive" },
  warning: { icon: TriangleAlert, className: "text-warning" },
  info: { icon: Info, className: "text-muted-foreground" },
};

/** The bell, with a dot while something is open; the notices show in a panel under it. Shared by every role's area. */
export function NotificationBell({ items, onDismiss }: Props) {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const navigate = useNavigate();
  const shown = items.filter((item) => !hidden.has(item.id));
  const urgent = shown.some((item) => item.tone === "urgent");

  const dismiss = (ids: string[]) => {
    setHidden((current) => new Set([...current, ...ids]));
    ids.forEach((id) => onDismiss?.(id));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("notifications.notificationsOpen", { shown: shown.length })} className="relative">
          <Bell className="size-5" />
          {shown.length > 0 && <span className={cn("absolute top-2 right-2 size-2 rounded-full ring-2 ring-background", urgent ? "bg-destructive" : "bg-primary")} />}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={16} aria-label={t("common.notifications")} className="w-96 max-w-[calc(100vw-2rem)] gap-0 p-0">
        <div className="flex items-center justify-between gap-2 border-b py-2 pr-2 pl-4">
          <p className="font-semibold">{t("common.notifications")}</p>
          <Button variant="ghost" size="sm" disabled={!shown.length} onClick={() => dismiss(shown.map((item) => item.id))}>
            <CheckCheck /> {t("common.clearAll")}
          </Button>
        </div>
        {shown.length === 0 ? (
          <p className="px-4 py-8 text-center text-muted-foreground">{t("notifications.youreAllCaughtUp")}</p>
        ) : (
          <ul className="max-h-[min(28rem,65svh)] overflow-y-auto overscroll-contain">
            {shown.map((item) => {
              const { icon: Icon, className } = LOOK[item.tone];
              const text = (
                <>
                  <span className="block font-semibold">{item.title}</span>
                  {item.detail && <span className="block text-sm text-muted-foreground">{item.detail}</span>}
                  {item.link && <span className="mt-1 block text-sm font-medium text-primary">{item.link.label}</span>}
                </>
              );
              return (
                <li key={item.id} className="flex items-start gap-3 border-b py-3 pr-2 pl-4 last:border-0">
                  <Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", className)} />
                  {item.link ? (
                    <button
                      type="button"
                      className="min-w-0 flex-1 rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/60"
                      onClick={() => {
                        setOpen(false);
                        navigate(item.link!.to);
                      }}
                    >
                      {text}
                    </button>
                  ) : (
                    <div className="min-w-0 flex-1">{text}</div>
                  )}
                  <Button variant="ghost" size="icon-sm" aria-label={t("notifications.dismissTitle", { title: item.title })} title={t("notifications.dismiss")} onClick={() => dismiss([item.id])}>
                    <X />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
