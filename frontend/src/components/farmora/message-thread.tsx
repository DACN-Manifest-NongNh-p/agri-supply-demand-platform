import { Fragment, useEffect, useRef, useState } from "react"
import { SendHorizontal } from "lucide-react"
import { messageTime } from "@/lib/messageTime"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { t } from "@/i18n"

export type ThreadMessage = { id: string; mine: boolean; text: string; at: number; /** Sender's name, needed only with three parties or more. */ author?: string }

const QUARTER = 15 * 60_000

/** A conversation and its box to write in. Messages less than 15 minutes apart share one time line. */
export function MessageThread({ messages, onSend, label, placeholder, compact }: { messages: ThreadMessage[]; onSend: (text: string) => void; label: string; placeholder: string; /** Fill a small window. */ compact?: boolean }) {
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [messages.length])
  const [draft, setDraft] = useState("")
  const send = () => {
    if (!draft.trim()) return
    onSend(draft.trim())
    setDraft("")
  }
  return (
    <div className={cn("flex flex-col", compact && "min-h-0 flex-1")}>
      <ol ref={list} role="log" aria-label={label} className={cn("flex flex-col overflow-y-auto", compact ? "min-h-0 flex-1 overscroll-contain p-3 *:first:mt-auto" : "max-h-96 p-4")}>
        {!messages.length && <li className="self-center text-sm text-muted-foreground">{t("messages.noMessagesYetSayHello")}</li>}
        {messages.map((message, index) => {
          const before = messages[index - 1]
          const showTime = !before || message.at - before.at >= QUARTER
          const follows = !showTime && before.mine === message.mine && before.author === message.author
          return (
            <Fragment key={message.id}>
              {showTime && <li className={cn("self-center text-xs text-muted-foreground", before && "mt-4")}>{messageTime(message.at)}</li>}
              <li className={cn("flex max-w-4/5 flex-col gap-1", message.mine ? "items-end self-end" : "items-start", follows ? "mt-0.5" : showTime ? "mt-2" : "mt-3")}>
                {message.mine ? <span className="sr-only">{t("messages.youLabel")}</span> : message.author && !follows && <span className="text-xs font-medium text-muted-foreground">{message.author}</span>}
                <p className={cn("rounded-lg px-3 py-2 wrap-anywhere whitespace-pre-wrap", message.mine ? "bg-primary text-primary-foreground" : "bg-muted")}>{message.text}</p>
              </li>
            </Fragment>
          )
        })}
      </ol>
      <form
        className={cn("flex items-end gap-2 border-t", compact ? "p-2.5" : "p-4")}
        onSubmit={(event) => {
          event.preventDefault()
          send()
        }}
      >
        <Textarea
          rows={1}
          aria-label={placeholder}
          placeholder={placeholder}
          maxLength={1000}
          className="max-h-32 min-h-control"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              send()
            }
          }}
        />
        <Button type="submit" size="icon" aria-label={t("common.send")}>
          <SendHorizontal />
        </Button>
      </form>
    </div>
  )
}
