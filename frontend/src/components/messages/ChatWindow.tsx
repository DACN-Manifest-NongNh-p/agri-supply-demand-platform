import { useEffect, useRef, type ReactNode } from "react";
import { ArrowLeft, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { closeWindow, useChatWindows } from "./chatWindows";
import { t } from "@/i18n";

type Props = {
  id: string;
  label: string;
  face: ReactNode;
  title: string;
  sub: ReactNode;
  tools?: ReactNode;
  className?: string;
  children: ReactNode;
} & Record<`data-${string}`, string | undefined>;

/** The frame shared by the conversation windows and the assistant's. Covers the screen on a phone. */
export function ChatWindow({ id, label, face, title, sub, tools, className, children, ...data }: Props) {
  const { focus, phone } = useChatWindows();
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    // On a phone the cursor stays out of the box, so the keyboard does not cover the conversation.
    if (focus.id === id) box.current?.querySelector<HTMLElement>(phone ? "button" : "textarea")?.focus();
  }, [focus, id, phone]);
  return (
    <section
      ref={box}
      {...data}
      role="dialog"
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing) closeWindow(id);
      }}
      className={cn(
        "flex h-[min(28rem,calc(100svh-5rem))] w-82 flex-col overflow-hidden rounded-t-xl border border-b-0 bg-card text-base text-card-foreground shadow-lg max-md:h-dvh max-md:w-full max-md:rounded-none max-md:border-0",
        className,
      )}
    >
      <header className="flex items-center gap-2 border-b py-2 pr-1.5 pl-3 max-md:pl-1.5">
        {phone && (
          <Button variant="ghost" size="icon" aria-label={t("common.back")} onClick={() => closeWindow(id)}>
            <ArrowLeft />
          </Button>
        )}
        {face}
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold" title={title}>
            {title}
          </p>
          {sub}
        </div>
        <div className="flex shrink-0">
          {tools}
          {!phone && (
            <Button variant="ghost" size="icon-sm" aria-label={t("common.close")} onClick={() => closeWindow(id)}>
              <X />
            </Button>
          )}
        </div>
      </header>
      {children}
    </section>
  );
}
