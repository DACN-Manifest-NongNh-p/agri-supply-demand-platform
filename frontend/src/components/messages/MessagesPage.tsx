import { useEffect, useRef, useState } from "react";
import { ArrowLeft, MessageCircle, MessageSquare, Send } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { conversationsOf, markRead, openConversation, otherSide, sendMessage, unreadIn, useConversations } from "@/lib/messageStore";
import { partyId, useParties } from "@/lib/parties";
import { PartyLink } from "@/components/parties/PartyLink";
import "@/components/parties/parties.css";
import { codeLabel, LOCALE, t } from "@/i18n";

const clock = new Intl.DateTimeFormat(LOCALE, { hour: "2-digit", minute: "2-digit" });
const dayAndTime = new Intl.DateTimeFormat(LOCALE, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

const when = (at: number) => (new Date(at).toDateString() === new Date().toDateString() ? clock.format(at) : dayAndTime.format(at));

/**
 * Messages between suppliers and buyers: one conversation per pair (and per offer or demand when it
 * was started from one). Both sides see the same thread. Deliveries are not discussed with drivers
 * here: problems on the road go to the coordinator.
 */
export function MessagesPage({ area, self }: { area: "supplier" | "buyer"; self: string }) {
  const all = useConversations();
  const parties = useParties();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState("");
  const [starting, setStarting] = useState("");
  const listEnd = useRef<HTMLLIElement>(null);

  const mine = conversationsOf(self, all);
  const shown = mine.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return otherSide(item, self).toLowerCase().includes(q) || item.context?.label.toLowerCase().includes(q) || item.messages.some((message) => message.text.toLowerCase().includes(q));
  });
  const selectedId = params.get("c");
  const selected = mine.find((item) => item.id === selectedId);
  const otherRole = area === "supplier" ? "buyer" : "supplier";
  const others = parties.filter((party) => party.role === otherRole);

  useEffect(() => {
    if (selected) markRead(selected.id, self);
    listEnd.current?.scrollIntoView({ block: "end" });
  }, [selected, self]);

  const select = (id: string | null) =>
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (id) next.set("c", id);
      else next.delete("c");
      return next;
    });

  const start = (name: string) => {
    if (!name) return;
    const id = area === "supplier" ? openConversation(self, name) : openConversation(name, self);
    setStarting("");
    select(id);
  };

  return (
    <main className="ph-main">
      <section className="ph-page-head ph-page-head--icon">
        <div>
          <h1>
            <span className="ph-title-icon" aria-hidden="true">
              <MessageSquare size={22} />
            </span>
            {t("messages.talkTo", { audience: area === "supplier" ? t("common.buyersInline") : t("common.suppliersInline") })}
          </h1>
          <p className="ph-hello-summary">
            {t("messages.agreePackingTimingQualityBeforeConfirm")}
          </p>
        </div>
        <label className="ph-field" style={{ minWidth: 240 }}>
          <span>{t("messages.newConversation")}</span>
          <select value={starting} onChange={(event) => start(event.target.value)}>
            <option value="">{t("messages.chooseA", { otherRole: codeLabel(otherRole) })}</option>
            {others.map((party) => (
              <option key={party.id} value={party.name}>
                {party.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      <div className={selected ? "ms-page has-open" : "ms-page"}>
        <div className="ms-list-wrap">
          <div className="ms-list-search">
            <input type="search" placeholder={t("messages.searchMessages")} value={query} onChange={(event) => setQuery(event.target.value)} aria-label={t("messages.searchMessages")} />
          </div>
          <ul className="ms-list" aria-label={t("messages.conversations")}>
            {shown.length === 0 && <li className="ms-empty">{t("messages.noConversationsYet")}</li>}
            {shown.map((item) => {
              const unread = unreadIn(item, self);
              const last = item.messages.at(-1);
              return (
                <li key={item.id}>
                  <button type="button" className="ms-item" aria-current={item.id === selected?.id} onClick={() => select(item.id)}>
                    <span className="ms-item-top">
                      <strong>{otherSide(item, self)}</strong>
                      {unread > 0 ? <span className="ms-unread">{unread}</span> : last && <small>{when(last.at)}</small>}
                    </span>
                    {item.context && <small>{item.context.label}</small>}
                    <small>{last ? last.text : t("messages.noMessagesYet")}</small>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        <section className="ms-view" aria-label={t("messages.conversation")}>
          {selected ? (
            <>
              <header className="ms-view-head">
                <div>
                  <button type="button" className="ph-link-btn" onClick={() => select(null)}>
                    <ArrowLeft size={14} /> {t("common.all")}
                  </button>
                  <h2>
                    <PartyLink name={otherSide(selected, self)} role={otherRole} />
                  </h2>
                </div>
                {selected.context && <span className="ms-context">{selected.context.label}</span>}
              </header>
              <ol className="ms-messages">
                {selected.messages.length === 0 && <li className="ms-empty">{t("messages.sayHelloGetNoticeAppEmail")}</li>}
                {selected.messages.map((message) => (
                  <li key={message.id} className={message.from === partyId(self) ? "ms-bubble ms-bubble--mine" : "ms-bubble"}>
                    {message.text}
                    <time dateTime={new Date(message.at).toISOString()}>{when(message.at)}</time>
                  </li>
                ))}
                <li ref={listEnd} aria-hidden="true" />
              </ol>
              <form
                className="ms-compose"
                onSubmit={(event) => {
                  event.preventDefault();
                  sendMessage(selected.id, self, draft);
                  setDraft("");
                }}
              >
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={draft}
                  placeholder={t("messages.messagePlaceholder")}
                  aria-label={t("common.message")}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      sendMessage(selected.id, self, draft);
                      setDraft("");
                    }
                  }}
                />
                <button type="submit" className="ph-btn ph-btn--primary" disabled={!draft.trim()} aria-label={t("common.send")}>
                  <Send size={16} />
                </button>
              </form>
            </>
          ) : (
            <div className="ms-empty">
              <p>
                <MessageCircle size={28} />
                <br />
                {t("messages.pickConversationStartOneCard", { otherRole: codeLabel(otherRole) })}
              </p>
            </div>
          )}
        </section>
      </div>
      <p className="ms-policy">{t("messages.farmoraKeepsMessagesCoordinatorHelpDeal")}</p>
    </main>
  );
}
