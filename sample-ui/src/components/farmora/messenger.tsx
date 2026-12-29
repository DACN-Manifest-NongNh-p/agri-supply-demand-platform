import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft, Bot, Check, MessageCircle, Minus, RotateCcw, Search, X } from "lucide-react"
import { plain } from "@/lib/format"
import { cn } from "@/lib/utils"
import { answerOf, suggestionsOf } from "@/sample/assistant"
import { chatsOf, type Chat } from "@/sample/messages"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { MessageThread, type Message } from "@/components/farmora/message-thread"

/** Trợ lý AI là một cửa sổ như mọi cuộc trò chuyện, nên hai loại xếp cạnh nhau và cùng chịu một giới hạn số cửa sổ. */
const AI = "ai"
type Assistant = { messages: Message[]; waiting: boolean; unread: boolean; suggestions: string[] }

type Messenger = {
  assistant: Assistant
  ask: (text: string) => void
  restart: () => void
  seen: () => void
  chats: Chat[]
  windows: { id: string; min: boolean }[]
  /** Mã các cửa sổ đang hiện; cửa sổ dư nằm ở cột nút tròn. */
  shown: string[]
  /** Cửa sổ vừa được mở, để đưa con trỏ vào ô nhập. */
  focus: { id: string; at: number }
  open: (id: string) => void
  minimize: (id: string) => void
  close: (id: string) => void
  read: (id?: string) => void
  send: (id: string, text: string) => void
}
const Context = createContext<Messenger | null>(null)

/** Giữ tin nhắn chung cho danh sách, cửa sổ nhỏ và khung trao đổi trong trang đơn hàng, nên nhắn ở đâu cũng thấy ở chỗ còn lại. */
export function MessengerProvider({ area, children }: { area: string; children: ReactNode }) {
  const [chats, setChats] = useState(() => chatsOf(area))
  const [windows, setWindows] = useState<Messenger["windows"]>([])
  const [focus, setFocus] = useState({ id: "", at: 0 })
  const [talk, setTalk] = useState<Message[]>([])
  const [waiting, setWaiting] = useState(false)
  const [seenCount, setSeenCount] = useState(0)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  const wide = useMedia("(min-width: 80rem)")
  const medium = useMedia("(min-width: 60rem)")
  const limit = wide ? 3 : medium ? 2 : 1
  const value = useMemo<Messenger>(() => {
    const read = (id?: string) => setChats((now) => (now.some((chat) => chat.unread && (!id || chat.id === id)) ? now.map((chat) => (!id || chat.id === id ? { ...chat, unread: false } : chat)) : now))
    const visible = (now: Messenger["windows"]) => now.filter((item) => !item.min).slice(-limit).map((item) => item.id)
    return {
      chats, windows, focus, read,
      shown: visible(windows),
      assistant: {
        messages: [{ id: "hello", mine: false, text: "Chào bạn, tôi là trợ lý tự động của Farmora. Bạn cần hỏi gì về đơn hàng, giá hay quy định?", time: "" }, ...talk],
        waiting,
        unread: talk.length > seenCount,
        suggestions: suggestionsOf(area).filter((text) => !talk.some((message) => message.mine && message.text === text)),
      },
      ask: (text) => {
        const time = new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit" }).format(new Date())
        setTalk((now) => [...now, { id: `q${now.length}`, mine: true, text, time }])
        setWaiting(true)
        window.clearTimeout(timer.current)
        timer.current = window.setTimeout(() => {
          const { text: reply, source, link } = answerOf(area, text)
          setTalk((now) => [...now, { id: `a${now.length}`, mine: false, text: reply, source, link, time }])
          setWaiting(false)
        }, 900)
      },
      restart: () => { window.clearTimeout(timer.current); setTalk([]); setSeenCount(0); setWaiting(false) },
      seen: () => setSeenCount(talk.length),
      open: (id) => {
        setWindows((now) => (visible(now).includes(id) ? now : [...now.filter((item) => item.id !== id), { id, min: false }]))
        setFocus((now) => ({ id, at: now.at + 1 }))
        read(id)
      },
      minimize: (id) => setWindows((now) => now.map((item) => (item.id === id ? { ...item, min: true } : item))),
      close: (id) => setWindows((now) => now.filter((item) => item.id !== id)),
      send: (id, text) =>
        setChats((now) => {
          const chat = now.find((item) => item.id === id)
          if (!chat) return now
          const next = { ...chat, unread: false, messages: [...chat.messages, { id: `${id}-${chat.messages.length}`, mine: true, text, time: "Vừa xong" }] }
          return [next, ...now.filter((item) => item.id !== id)]
        }),
    }
  }, [area, limit, chats, windows, focus, talk, waiting, seenCount])
  return <Context value={value}>{children}</Context>
}

function useMessenger() {
  const value = useContext(Context)
  if (!value) throw new Error("Cần bọc trong MessengerProvider")
  return value
}

function useMedia(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query)
      media.addEventListener("change", notify)
      return () => media.removeEventListener("change", notify)
    },
    () => window.matchMedia(query).matches
  )
}

/** Bỏ loại hình ở đầu tên để hai chữ cái phân biệt được đối tác: "HTX Xoài Thuận Nam" thành "TN". */
const initials = (name: string) => name.split(",")[0].split(" ").slice(-2).map((word) => word[0]).join("").toUpperCase()

function Face({ name, className }: { name: string; className?: string }) {
  return (
    <Avatar className={cn("size-10", className)}>
      <AvatarFallback className="bg-secondary text-sm font-semibold text-secondary-foreground">{initials(name)}</AvatarFallback>
    </Avatar>
  )
}

/** Nút tin nhắn trên thanh menu, mở danh sách các cuộc trò chuyện. */
export function MessagesButton() {
  const { chats, open, read } = useMessenger()
  const [shown, setShown] = useState(false)
  const [query, setQuery] = useState("")
  const picked = useRef(false)
  const started = chats.filter((chat) => chat.messages.length)
  const unread = started.filter((chat) => chat.unread).length
  const found = started.filter((chat) => plain(`${chat.name} ${chat.about}`).includes(plain(query.trim())))
  if (!chats.length) return null
  return (
    <Popover open={shown} onOpenChange={(next) => { setShown(next); if (next) { picked.current = false; setQuery("") } }}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Tin nhắn, ${unread} chưa đọc`} className="relative">
          <MessageCircle className="size-5" />
          {unread > 0 && <span className="absolute top-2 right-2 size-2 rounded-full bg-primary ring-2 ring-background" />}
        </Button>
      </PopoverTrigger>
      {/* Chọn một tin thì con trỏ sang cửa sổ vừa mở, không quay về nút này. */}
      <PopoverContent align="end" collisionPadding={16} className="w-96 max-w-[calc(100vw-2rem)] gap-0 p-0" onCloseAutoFocus={(event) => picked.current && event.preventDefault()}>
        <div className="flex items-center justify-between gap-2 py-2 pr-2 pl-4">
          <h2 className="font-semibold">Tin nhắn</h2>
          <Button variant="ghost" size="sm" disabled={!unread} onClick={() => read()}>
            <Check /> Đọc hết
          </Button>
        </div>
        <div className="border-b px-4 pb-3">
          <div className="relative">
          <Search aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input type="search" aria-label="Tìm tin nhắn" placeholder="Tên đối tác hoặc mã đơn" className="pl-9" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
        </div>
        <ul className="max-h-[min(26rem,60svh)] overflow-y-auto overscroll-contain p-1.5">
          {found.map((chat) => {
            const last = chat.messages[chat.messages.length - 1]
            return (
              <li key={chat.id}>
                <button type="button" onClick={() => { picked.current = true; setShown(false); open(chat.id) }} className="flex w-full items-center gap-3 rounded-lg p-2.5 text-left outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/60">
                  <Face name={chat.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className={cn("truncate", chat.unread ? "font-semibold" : "font-medium")}>{chat.name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground">{last.time.split(", ").pop()}</span>
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{chat.about}</span>
                    <span className={cn("block truncate text-sm", chat.unread ? "font-medium" : "text-muted-foreground")}>{last.mine ? "Bạn: " : last.author ? `${last.author}: ` : ""}{last.text}</span>
                  </span>
                  {chat.unread && (
                    <span className="size-2.5 shrink-0 rounded-full bg-primary">
                      <span className="sr-only">Chưa đọc</span>
                    </span>
                  )}
                </button>
              </li>
            )
          })}
          {!found.length && <li className="px-4 py-8 text-center text-muted-foreground">Không có tin nhắn phù hợp.</li>}
        </ul>
      </PopoverContent>
    </Popover>
  )
}

/**
 * Góc dưới bên phải: nút trợ lý AI luôn ở dưới cùng, trò chuyện thu nhỏ xếp phía trên, cửa sổ đang mở nằm bên trái cột nút.
 * Cửa sổ trợ lý luôn nằm sát nút của nó. Màn hình hẹp thì mở được ít cửa sổ hơn; cửa sổ dư lui về cột nút, không đè lên nhau.
 * Trên điện thoại mỗi lần chỉ có một cuộc trò chuyện, phủ hết màn hình.
 */
export function ChatDock() {
  const { assistant, chats, windows, shown, open, close } = useMessenger()
  const phone = !useMedia("(min-width: 48rem)")
  const talking = shown.includes(AI)
  const bubbles = windows.filter((item) => item.id !== AI && !shown.includes(item.id))
  const full = phone && shown.length > 0
  // Thông báo nhanh cũng nằm ở góc này: nâng lên để không che ô nhập tin và các nút tròn.
  const column = `${bubbles.length * 3.5 + 4}rem`
  const lift = full ? "0px" : shown.length ? `max(min(28rem, 100svh - 9rem), ${column})` : column
  useEffect(() => {
    document.documentElement.style.setProperty("--dock", lift)
    return () => { document.documentElement.style.removeProperty("--dock") }
  }, [lift])
  const chatOf = (id: string) => chats.find((chat) => chat.id === id)!
  return (
    <div className={cn("pointer-events-none fixed right-4 bottom-0 z-40 flex items-end gap-3 *:pointer-events-auto max-md:bottom-[calc(4.25rem+env(safe-area-inset-bottom))]", full && "inset-0 z-50 max-md:bottom-0")}>
      {shown.filter((id) => id !== AI).map((id) => <ChatWindow key={id} chat={chatOf(id)} phone={phone} />)}
      {talking && <AssistantWindow phone={phone} />}
      {!full && (
        <div className="flex flex-col gap-2 pb-4">
          {bubbles.length > 0 && (
            <ul aria-label="Trò chuyện đang thu nhỏ" className="flex flex-col gap-2">
              {bubbles.map(({ id }) => (
                <li key={id} className="group relative">
                  <button type="button" title={`${chatOf(id).name}, ${id}`} aria-label={`Mở lại trò chuyện với ${chatOf(id).name}, ${id}`} onClick={() => open(id)} className="block rounded-full shadow-md ring-2 ring-card outline-none focus-visible:ring-3 focus-visible:ring-ring">
                    <Face name={chatOf(id).name} className="size-12" />
                  </button>
                  <button type="button" aria-label={`Đóng trò chuyện với ${chatOf(id).name}, ${id}`} onClick={() => close(id)} className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full border bg-card opacity-0 shadow-sm outline-none group-hover:opacity-100 focus-visible:opacity-100 focus-visible:ring-3 focus-visible:ring-ring/60 [@media(hover:none)]:opacity-100">
                    <X className="size-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            title="Trợ lý AI"
            aria-label={assistant.unread && !talking ? "Trợ lý AI, có câu trả lời mới" : "Trợ lý AI"}
            aria-expanded={talking}
            onClick={() => (talking ? close(AI) : open(AI))}
            className="relative grid size-12 place-items-center rounded-full bg-lime text-lime-foreground shadow-md ring-2 ring-card outline-none hover:bg-[color-mix(in_oklab,var(--lime),white_20%)] focus-visible:ring-3 focus-visible:ring-ring"
          >
            {talking ? <X className="size-5" /> : <Bot className="size-6" />}
            {assistant.unread && !talking && <span className="absolute top-0 right-0 size-3 rounded-full bg-mango ring-2 ring-card" />}
          </button>
        </div>
      )}
    </div>
  )
}

/** Khung chung của cửa sổ trò chuyện và cửa sổ trợ lý. */
function Window({ id, label, face, title, sub, tools, phone, children }: { id: string; label: string; face: ReactNode; title: string; sub: ReactNode; tools?: ReactNode; phone: boolean; children: ReactNode }) {
  const { focus, close } = useMessenger()
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    if (focus.id === id) box.current?.querySelector<HTMLElement>(phone ? "button" : "textarea")?.focus()
  }, [focus, id, phone])
  return (
    <section
      ref={box}
      role="dialog"
      aria-label={label}
      onKeyDown={(event) => { if (event.key === "Escape" && !event.nativeEvent.isComposing) close(id) }}
      className="flex h-[min(28rem,calc(100svh-5rem))] w-82 flex-col overflow-hidden rounded-t-xl border border-b-0 bg-card text-card-foreground shadow-lg max-md:h-dvh max-md:w-full max-md:rounded-none max-md:border-0"
    >
      <header className="flex items-center gap-2 border-b py-2 pr-1.5 pl-3 max-md:pl-1.5">
        {phone && <Button variant="ghost" size="icon" aria-label="Quay lại" onClick={() => close(id)}><ArrowLeft /></Button>}
        {face}
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-sans text-base font-semibold" title={title}>{title}</h2>
          {sub}
        </div>
        <div className="flex shrink-0">
          {tools}
          {!phone && <Button variant="ghost" size="icon-sm" aria-label="Đóng" onClick={() => close(id)}><X /></Button>}
        </div>
      </header>
      {children}
    </section>
  )
}

function ChatWindow({ chat, phone }: { chat: Chat; phone: boolean }) {
  const { close, minimize, send } = useMessenger()
  return (
    <Window
      id={chat.id}
      phone={phone}
      label={`Trò chuyện với ${chat.name}, ${chat.id}`}
      face={<Face name={chat.name} className="size-9" />}
      title={chat.name}
      sub={<Link to={chat.to} onClick={() => phone && close(chat.id)} title={chat.about} className="block truncate text-xs font-medium text-primary underline-offset-4 hover:underline">{chat.action} {chat.id}</Link>}
      tools={!phone && <Button variant="ghost" size="icon-sm" aria-label="Thu nhỏ" onClick={() => minimize(chat.id)}><Minus /></Button>}
    >
      <MessageThread compact label={`Tin nhắn với ${chat.name}`} placeholder="Nhập tin nhắn" messages={chat.messages} onSend={(text) => send(chat.id, text)} />
    </Window>
  )
}

function AssistantWindow({ phone }: { phone: boolean }) {
  const { assistant, ask, restart, seen, close } = useMessenger()
  const { messages, unread, waiting, suggestions } = assistant
  useEffect(() => {
    if (unread) seen()
  }, [unread, seen])
  return (
    <Window
      id={AI}
      phone={phone}
      label="Trò chuyện với trợ lý AI"
      face={<span className="grid size-9 shrink-0 place-items-center rounded-full bg-lime text-lime-foreground"><Bot className="size-5" /></span>}
      title="Trợ lý Farmora"
      sub={<p className="truncate text-xs text-muted-foreground">AI trả lời tự động, có thể sai</p>}
      tools={<Button variant="ghost" size={phone ? "icon" : "icon-sm"} aria-label="Bắt đầu lại" title="Bắt đầu lại" disabled={messages.length === 1} onClick={restart}><RotateCcw /></Button>}
    >
      <MessageThread compact label="Trao đổi với trợ lý AI" placeholder="Hỏi trợ lý" messages={messages} waiting={waiting} suggestions={suggestions} onSend={ask} onLink={() => phone && close(AI)} />
    </Window>
  )
}

/** Khung trao đổi đặt trong trang, dùng chung tin nhắn với cửa sổ nhỏ. */
export function ChatThread({ id, placeholder }: { id: string; placeholder: string }) {
  const { chats, read, send } = useMessenger()
  const chat = chats.find((item) => item.id === id)
  const unread = !!chat?.unread
  useEffect(() => {
    if (unread) read(id)
  }, [unread, id, read])
  if (!chat) return null
  return <MessageThread label={`Tin nhắn với ${chat.name}`} placeholder={placeholder} messages={chat.messages} onSend={(text) => send(id, text)} />
}
