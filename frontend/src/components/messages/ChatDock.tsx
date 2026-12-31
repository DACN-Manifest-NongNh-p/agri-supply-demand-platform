// Messages without leaving the page: the button in the menu bar lists the conversations; picking one opens a small
// window at the bottom right, beside the assistant's button. Same data as the messages page (lib/messageStore).
import { useEffect, useRef, useState } from "react";
import { CheckCheck, Maximize2, MessageCircle, Minus, Search, X } from "lucide-react";
import { Link } from "react-router-dom";
import { AvatarFallback, Avatar as Frame } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MessageThread } from "@/components/farmora/message-thread";
import { messageTime } from "@/lib/messageTime";
import { initials } from "@/components/profile/profileStore";
import { conversationsOf, markRead, otherSide, sendMessage, unreadIn, useConversations, type Conversation } from "@/lib/messageStore";
import { partyId } from "@/lib/parties";
import { matchesQuery } from "@/lib/text";
import { cn } from "@/lib/utils";
import { ChatWindow } from "./ChatWindow";
import { ASSISTANT, closeConversations, closeWindow, minimizeWindow, openWindow, useChatWindows } from "./chatWindows";
import { t } from "@/i18n";

type Props = {
  area: "supplier" | "buyer";
  /** The business the user acts for. */
  self: string;
};

function Face({ name, className }: { name: string; className?: string }) {
  return (
    <Frame className={cn("size-10", className)} aria-hidden="true">
      <AvatarFallback className="bg-secondary text-sm font-semibold text-secondary-foreground">{initials(name)}</AvatarFallback>
    </Frame>
  );
}

/** The messages button of the menu bar, with a dot while something is unread. */
export function MessagesButton({ area, self }: Props) {
  const all = useConversations();
  const [shown, setShown] = useState(false);
  const [query, setQuery] = useState("");
  const picked = useRef(false);
  const mine = conversationsOf(self, all).filter((item) => item.messages.length > 0);
  const unread = mine.filter((item) => unreadIn(item, self) > 0);
  const found = mine.filter((item) => matchesQuery(query, [otherSide(item, self), item.context?.label]));

  return (
    <Popover
      open={shown}
      onOpenChange={(next) => {
        setShown(next);
        if (next) {
          picked.current = false;
          setQuery("");
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t("messages.messagesUnread", { unread: unread.length })} className="relative">
          <MessageCircle className="size-5" />
          {unread.length > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-background" />}
        </Button>
      </PopoverTrigger>
      {/* After picking a conversation the cursor goes to its window, not back to this button. */}
      <PopoverContent align="end" collisionPadding={16} aria-label={t("common.messages")} className="w-96 max-w-[calc(100vw-2rem)] gap-0 p-0" onCloseAutoFocus={(event) => picked.current && event.preventDefault()}>
        <div className="flex items-center justify-between gap-2 py-2 pr-2 pl-4">
          <p className="font-semibold">{t("common.messages")}</p>
          <Button variant="ghost" size="sm" disabled={!unread.length} onClick={() => unread.forEach((item) => markRead(item.id, self))}>
            <CheckCheck /> {t("messages.markAllRead")}
          </Button>
        </div>
        <div className="border-b px-4 pb-3">
          <div className="relative">
            <Search aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" aria-label={t("messages.findAConversation")} placeholder={area === "supplier" ? t("messages.buyerOrDemand") : t("messages.supplierOrDemand")} className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
        </div>
        <ul className="max-h-[min(24rem,55svh)] overflow-y-auto overscroll-contain p-1.5">
          {found.map((item) => {
            const last = item.messages[item.messages.length - 1];
            const isNew = unreadIn(item, self) > 0;
            const name = otherSide(item, self);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className="flex w-full items-center gap-3 rounded-lg p-2.5 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/60"
                  onClick={() => {
                    picked.current = true;
                    setShown(false);
                    openWindow(item.id);
                  }}
                >
                  <Face name={name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className={cn("truncate", isNew ? "font-semibold" : "font-medium")}>{name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{messageTime(last.at)}</span>
                    </span>
                    {item.context && <span className="block truncate text-xs text-muted-foreground">{item.context.label}</span>}
                    <span className={cn("block truncate text-sm", isNew ? "font-medium" : "text-muted-foreground")}>
                      {last.from === partyId(self) && t("messages.youPrefix")}
                      {last.text}
                    </span>
                  </span>
                  {isNew && (
                    <span className="size-2.5 shrink-0 rounded-full bg-primary">
                      <span className="sr-only">{t("messages.unread")}</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
          {!found.length && <li className="px-4 py-8 text-center text-muted-foreground">{mine.length ? t("messages.noConversationMatches") : t("messages.noConversationsYet")}</li>}
        </ul>
        <div className="border-t p-1.5">
          <Button variant="ghost" className="w-full" asChild>
            <Link
              to={`/${area}/messages`}
              onClick={() => {
                picked.current = true;
                setShown(false);
              }}
            >
              {t("messages.openAllMessages")}
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * The bottom-right corner: conversation windows to the left of the assistant, and the ones that are minimised or do
 * not fit as round buttons above the assistant's button.
 */
export function ChatDock({ area, self }: Props) {
  const all = useConversations();
  const { shown, waiting, phone } = useChatWindows();
  useEffect(() => closeConversations, []);
  const mine = conversationsOf(self, all);
  const pick = (ids: string[]) => ids.map((id) => mine.find((item) => item.id === id)).filter((item): item is Conversation => !!item);
  const open = pick(shown);
  const round = pick(waiting);

  if (phone && open.length > 0) {
    return (
      <div className="fixed inset-0 z-50">
        <ConversationWindow item={open[0]} area={area} self={self} phone />
      </div>
    );
  }
  return (
    <>
      <div className={cn("pointer-events-none fixed bottom-0 z-40 flex items-end gap-3 *:pointer-events-auto", shown.includes(ASSISTANT) ? "right-[26rem]" : "right-19")}>
        {open.map((item) => (
          <ConversationWindow key={item.id} item={item} area={area} self={self} />
        ))}
      </div>
      {round.length > 0 && !(phone && shown.length > 0) && (
        <ul aria-label={t("messages.minimisedConversations")} className="fixed right-4 bottom-[calc(4.5rem+var(--bottom-menu,0px))] z-40 flex flex-col gap-2">
          {round.map((item) => {
            const name = otherSide(item, self);
            return (
              <li key={item.id} className="group relative">
                <button type="button" title={name} aria-label={t("messages.openTheConversationWith", { name })} onClick={() => openWindow(item.id)} className="block rounded-full shadow-md ring-2 ring-card outline-none focus-visible:ring-3 focus-visible:ring-ring">
                  <Face name={name} className="size-12" />
                </button>
                {unreadIn(item, self) > 0 && <span className="absolute bottom-0 left-0 size-3 rounded-full bg-primary ring-2 ring-card" />}
                <button
                  type="button"
                  aria-label={t("messages.closeTheConversationWith", { name })}
                  onClick={() => closeWindow(item.id)}
                  className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full border bg-card opacity-0 shadow-sm outline-none group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/60 [@media(hover:none)]:opacity-100"
                >
                  <X className="size-3" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function ConversationWindow({ item, area, self, phone }: Props & { item: Conversation; phone?: boolean }) {
  const name = otherSide(item, self);
  const me = partyId(self);
  const unread = unreadIn(item, self);
  useEffect(() => {
    if (unread) markRead(item.id, self);
  }, [unread, item.id, self]);
  return (
    <ChatWindow
      id={item.id}
      label={t("messages.conversationWith", { name })}
      face={<Face name={name} className="size-9" />}
      title={name}
      sub={
        <p className="truncate text-xs text-muted-foreground" title={item.context?.label}>
          {item.context?.label ?? (area === "supplier" ? t("common.buyer") : t("common.supplier"))}
        </p>
      }
      tools={
        <>
          <Button variant="ghost" size={phone ? "icon" : "icon-sm"} aria-label={t("messages.openMessagesPage")} title={t("messages.openMessagesPage")} asChild>
            <Link to={`/${area}/messages?c=${item.id}`} onClick={() => closeWindow(item.id)}>
              <Maximize2 />
            </Link>
          </Button>
          {!phone && (
            <Button variant="ghost" size="icon-sm" aria-label={t("messages.minimise")} title={t("messages.minimise")} onClick={() => minimizeWindow(item.id)}>
              <Minus />
            </Button>
          )}
        </>
      }
    >
      <MessageThread
        compact
        label={t("messages.messagesWith", { name })}
        placeholder={t("messages.writeAMessage")}
        messages={item.messages.map((message) => ({ id: message.id, mine: message.from === me, text: message.text, at: message.at }))}
        onSend={(text) => sendMessage(item.id, self, text)}
      />
    </ChatWindow>
  );
}
