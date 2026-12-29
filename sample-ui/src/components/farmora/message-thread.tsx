import { Fragment, useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, SendHorizontal } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

export type Message = { id: string; mine: boolean; text: string; time: string; /** Tên người gửi, chỉ cần khi có từ ba bên. */ author?: string; /** Câu trả lời dựa vào đâu, dùng cho trợ lý. */ source?: string; link?: { label: string; to: string } }

/** Hai tin cách nhau dưới 15 phút trong cùng một ngày thì chung một dòng thời gian. */
function sameMoment(a: string, b: string) {
  if (a === b) return true
  const [x, y] = [a, b].map((time) => /^(\d{2}):(\d{2})(.*)$/.exec(time))
  return !!x && !!y && x[3] === y[3] && Math.abs(Number(x[1]) * 60 + Number(x[2]) - Number(y[1]) * 60 - Number(y[2])) < 15
}

/** Khung trao đổi, dùng chung cho tin nhắn giữa hai bên và trợ lý AI. */
export function MessageThread({ initial = [], messages: given, onSend, label, placeholder, compact, waiting, suggestions = [], onLink }: { /** Bên kia đang soạn: hiện dấu chờ và khóa nút gửi. */ waiting?: boolean; /** Câu hỏi gợi ý, bấm là gửi. */ suggestions?: string[]; onLink?: () => void; initial?: Message[]; /** Khi tin nhắn được giữ ở ngoài. */ messages?: Message[]; onSend?: (text: string) => void; label: string; placeholder: string; /** Lấp đầy cửa sổ nhỏ. */ compact?: boolean }) {
  const [own, setMessages] = useState(initial)
  const messages = given ?? own
  const list = useRef<HTMLOListElement>(null)
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight
  }, [messages.length, waiting])
  const [draft, setDraft] = useState("")
  const send = () => {
    if (!draft.trim() || waiting) return
    if (onSend) {
      onSend(draft.trim())
      return setDraft("")
    }
    const time = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" }).format(new Date())
    setMessages([...messages, { id: String(messages.length), mine: true, text: draft.trim(), time }])
    setDraft("")
  }
  return (
    <div className={cn("flex flex-col", compact && "min-h-0 flex-1")}>
      <ol ref={list} role="log" aria-label={label} className={cn("flex flex-col overflow-y-auto", compact ? "min-h-0 flex-1 overscroll-contain p-3 *:first:mt-auto" : "max-h-96 p-4")}>
        {!messages.length && <li className="self-center text-sm text-muted-foreground">Chưa có tin nhắn. Bạn nhắn trước nhé.</li>}
        {messages.map((message, index) => {
          const before = messages[index - 1]
          const showTime = !!message.time && !(before && sameMoment(before.time, message.time))
          const follows = !showTime && before?.mine === message.mine && before.author === message.author
          return (
            <Fragment key={message.id}>
              {showTime && <li className={cn("self-center text-xs text-muted-foreground", before && "mt-4")}>{message.time}</li>}
              <li className={cn("flex max-w-4/5 flex-col gap-1", message.mine ? "items-end self-end" : "items-start", follows ? "mt-0.5" : showTime ? "mt-2" : before && "mt-3")}>
                {message.mine ? <span className="sr-only">Bạn:</span> : message.author && !follows && <span className="text-xs font-medium text-muted-foreground">{message.author}</span>}
                <p className={cn("rounded-lg px-3 py-2 wrap-anywhere whitespace-pre-wrap", message.mine ? "bg-primary text-primary-foreground" : "bg-muted")}>{message.text}</p>
                {message.link && (
                  <Link to={message.link.to} onClick={onLink} className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
                    {message.link.label} <ArrowRight className="size-3.5" />
                  </Link>
                )}
                {message.source && <span className="text-xs text-muted-foreground">Nguồn: {message.source}</span>}
              </li>
            </Fragment>
          )
        })}
        {waiting && (
          <li className="mt-3 flex w-fit gap-1 rounded-lg bg-muted px-3 py-3.5">
            <span className="sr-only">Đang trả lời</span>
            {[0, 150, 300].map((delay) => <span key={delay} aria-hidden style={{ animationDelay: `${delay}ms` }} className="size-1.5 rounded-full bg-muted-foreground motion-safe:animate-bounce" />)}
          </li>
        )}
        {!waiting && onSend && suggestions.length > 0 && (
          <li className="mt-3">
            <ul aria-label="Câu hỏi gợi ý" className="flex flex-col items-start gap-1.5">
              {suggestions.map((text) => (
                <li key={text}>
                  <button type="button" onClick={() => onSend(text)} className="rounded-lg border bg-card px-3 py-1.5 text-left text-sm font-medium text-primary outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/60 max-md:py-2.5">{text}</button>
                </li>
              ))}
            </ul>
          </li>
        )}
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
        <Button type="submit" size="icon" aria-label="Gửi" disabled={waiting}>
          <SendHorizontal />
        </Button>
      </form>
    </div>
  )
}
