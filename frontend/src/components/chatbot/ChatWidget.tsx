import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Bot, Check, Circle, Crosshair, LoaderCircle, MessageCircle, Mic, MousePointer2, Send, Square, Trash2, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "@/lib/api";
import { AUTH_CALLBACK_PATH, isKeycloakAuthenticated } from "@/lib/keycloak";
import { historyFor, loadMessages, newMessage, resetMessages, saveMessages, suggestionsFor, type ChatMessage, type ChatSource } from "./chatStore";
import { looksLikeCommand, runCommands } from "./agent/commands";
import { clearMarkForUser, focusHandover, getAgentSpeed, hideBadges, hideCursor, setAgentSpeed, type AgentSpeed } from "./agent/cursor";
import { runAgentTurn } from "./agent/runner";
import { RichText } from "./RichText";
import { useVoiceInput, type VoicePhase } from "./voice/useVoiceInput";
import "./chatbot.css";

/** Sign-in screens have nothing for the assistant to do. */
const HIDDEN_ON = ["/login", "/signup", AUTH_CALLBACK_PATH];

/** What the input box says while the microphone is in use. */
const VOICE_PLACEHOLDER: Record<VoicePhase, string> = {
  idle: "Hỏi quy định hoặc nhờ thao tác trên trang…",
  starting: "Đang mở micro…",
  listening: "Đang nghe… hãy nói câu hỏi",
  hearing: "Đang nghe… dừng nói để kết thúc",
  recording: "Đang ghi âm… bấm ■ khi nói xong",
  transcribing: "Đang chuyển giọng nói thành chữ…",
};

const SPEEDS: { id: AgentSpeed; label: string; title: string }[] = [
  { id: "normal", label: "1×", title: "Tốc độ chuẩn (có chú thích)" },
  { id: "fast", label: "2×", title: "Tốc độ nhanh" },
  { id: "instant", label: "⚡", title: "Tức thì" },
];

/**
 * Assistant bubble in the bottom-right corner. Opened, it becomes a panel along the right edge
 * (a quarter of the width) and the page shrinks beside it, so what the assistant does stays visible.
 * Mounted once at the app root, so the conversation survives route changes.
 */
export function ChatWidget() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(loadMessages);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [speed, setSpeed] = useState<AgentSpeed>(getAgentSpeed);
  const runRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hidden = HIDDEN_ON.includes(pathname);
  const shown = open && !hidden;
  const voice = useVoiceInput(
    // The transcript is put in the box for the user to check; it is not sent.
    (text) => {
      setDraft((current) => (current.trim() ? `${current.trimEnd()} ${text}` : text));
      inputRef.current?.focus();
    },
    (text) => setMessages((current) => [...current, newMessage("action", text)]),
  );
  const { cancel: cancelVoice } = voice;

  useEffect(() => saveMessages(messages), [messages]);

  // The page makes room for the panel (see html.chat-open in chatbot.css).
  useEffect(() => {
    document.documentElement.classList.toggle("chat-open", shown);
    return () => document.documentElement.classList.remove("chat-open");
  }, [shown]);

  useEffect(() => {
    if (shown) inputRef.current?.focus();
    else cancelVoice();
  }, [shown, cancelVoice]);

  // Keep the newest message in view.
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, shown]);

  useEffect(() => () => runRef.current?.abort(), []);

  if (hidden) return null;

  const changeSpeed = (next: AgentSpeed) => {
    setSpeed(next);
    setAgentSpeed(next);
  };

  const log = (role: ChatMessage["role"], text: string, sources?: ChatSource[]) =>
    setMessages((current) => [...current, newMessage(role, text, sources)]);

  const logHandover = (buttonLabel: string) =>
    setMessages((current) => [
      ...current,
      {
        ...newMessage("handover", `Kiểm tra thông tin trên trang rồi tự bấm nút “${buttonLabel}”.`),
        handoverLabel: buttonLabel,
      },
    ]);

  const send = async (text: string) => {
    const prompt = text.trim();
    if (!prompt || busy) return;
    const history = historyFor(messages);
    log("user", prompt);
    setDraft("");
    const command = looksLikeCommand(prompt);
    if (!command && !isKeycloakAuthenticated()) {
      log("action", "Đăng nhập để hỏi trợ lý.");
      return;
    }
    const run = new AbortController();
    runRef.current = run;
    setBusy(true);
    hideBadges();
    clearMarkForUser();
    try {
      if (command) {
        await runCommands(prompt, { navigate, signal: run.signal, speed }, log);
      } else {
        const planId = newMessage("plan", "").id;
        const reply = await runAgentTurn(
          prompt,
          history,
          { navigate, signal: run.signal, speed },
          {
            onAction: (summary) => log("action", summary),
            onNarration: (narration) => log("action", narration),
            onHandover: (buttonLabel) => logHandover(buttonLabel),
            onPlan: (steps, current) => {
              if (!steps.length) return;
              setMessages((list) =>
                list.some((message) => message.id === planId)
                  ? list.map((message) => (message.id === planId ? { ...message, plan: { steps, current } } : message))
                  : [...list, { id: planId, role: "plan", text: "", plan: { steps, current } }],
              );
            },
          },
        );
        log("assistant", reply.answer, reply.sources);
      }
    } catch (error) {
      if (run.signal.aborted) return;
      if (error instanceof ApiError) log("action", error.message);
      else if (error instanceof TypeError) log("action", "Không kết nối được máy chủ. Thử lại sau.");
      else log(command ? "assistant" : "action", error instanceof Error ? error.message : String(error));
    } finally {
      if (runRef.current === run) runRef.current = null;
      setBusy(false);
      hideCursor();
    }
  };

  const onMic = () => {
    if (voice.phase === "idle") {
      if (!isKeycloakAuthenticated()) log("action", "Đăng nhập để hỏi trợ lý bằng giọng nói.");
      else void voice.start();
    } else if (voice.phase === "listening" || voice.phase === "hearing" || voice.phase === "recording") voice.stop();
    else voice.cancel();
  };
  const micLabel =
    voice.phase === "idle" ? "Nói câu hỏi" : voice.phase === "starting" || voice.phase === "transcribing" ? "Huỷ" : "Dừng ghi âm";

  const stop = () => {
    runRef.current?.abort();
    log("action", "Stopped.");
  };

  const clear = () => {
    runRef.current?.abort();
    hideBadges();
    clearMarkForUser();
    setMessages(resetMessages());
  };

  const onLocateHandover = async () => {
    const ok = await focusHandover();
    if (!ok) log("action", "Nút bàn giao không còn trên trang hiện tại.");
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send(draft);
  };

  // Enter sends, Shift+Enter starts a new line.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send(draft);
    }
  };

  if (!shown) {
    return (
      <button type="button" className="cw-bubble" data-react-aria-top-layer="true" aria-label="Open assistant" onClick={() => setOpen(true)}>
        <MessageCircle size={24} />
      </button>
    );
  }

  return (
    <aside
      className="cw-panel"
      // Keeps the assistant usable while one of the page's dialogs is open.
      data-react-aria-top-layer="true"
      aria-label="Assistant"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <header className="cw-head">
        <span className="cw-avatar">
          <Bot size={18} />
        </span>
        <div className="cw-title">
          <strong>Farm assistant</strong>
          <small>{busy ? "Working…" : "Ready"}</small>
        </div>
        <div className="cw-speed" role="group" aria-label="Tốc độ con trỏ">
          {SPEEDS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={speed === item.id ? "cw-speed-btn is-active" : "cw-speed-btn"}
              title={item.title}
              aria-pressed={speed === item.id}
              onClick={() => changeSpeed(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {busy && (
          <button type="button" className="cw-icon cw-icon--stop" aria-label="Stop" title="Stop" onClick={stop}>
            <Square size={14} />
          </button>
        )}
        <button type="button" className="cw-icon" aria-label="Clear chat" title="Clear chat" onClick={clear}>
          <Trash2 size={16} />
        </button>
        <button type="button" className="cw-icon" aria-label="Close assistant" title="Close" onClick={() => setOpen(false)}>
          <X size={18} />
        </button>
      </header>

      <div className="cw-list" ref={listRef} aria-live="polite">
        {messages.map((message) =>
          message.role === "plan" && message.plan ? (
            <ol key={message.id} className="cw-plan" aria-label="Kế hoạch">
              {message.plan.steps.map((step, index) => {
                const state = index + 1 < message.plan!.current ? "done" : index + 1 === message.plan!.current ? "now" : "todo";
                return (
                  <li key={index} className={`cw-plan-step is-${state}`}>
                    {state === "done" ? <Check size={14} /> : state === "now" ? <LoaderCircle size={14} className="cw-spin" /> : <Circle size={14} />}
                    <span>{step}</span>
                  </li>
                );
              })}
            </ol>
          ) : message.role === "handover" ? (
            <div key={message.id} className="cw-handover-card" role="status">
              <div className="cw-handover-body">
                <strong>Đến lượt bạn chốt: “{message.handoverLabel ?? "Xác nhận"}”</strong>
                <span>Kiểm tra lại thông tin đã điền rồi tự bấm nút đang được khoanh sáng trên trang.</span>
              </div>
              <button type="button" className="cw-handover-locate" onClick={() => void onLocateHandover()}>
                <Crosshair size={12} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />
                Chỉ lại vị trí
              </button>
            </div>
          ) : message.role === "action" ? (
            <p key={message.id} className="cw-action">
              <MousePointer2 size={12} />
              {message.text}
            </p>
          ) : message.role === "assistant" ? (
            <div key={message.id} className="cw-msg cw-msg--assistant">
              <RichText text={message.text} />
              {message.sources && (
                <details className="cw-sources">
                  <summary>Nguồn ({message.sources.length})</summary>
                  <ol>
                    {message.sources.map((source) => (
                      <li key={source.n} value={source.n} title={source.text}>
                        {source.headingPath}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
          ) : (
            <p key={message.id} className={`cw-msg cw-msg--${message.role}`}>
              {message.text}
            </p>
          ),
        )}
        {busy && (
          <p className="cw-msg cw-msg--assistant cw-typing" aria-label="Assistant is typing">
            <span />
            <span />
            <span />
          </p>
        )}
      </div>

      <div className="cw-chips">
        {suggestionsFor(pathname).map((text) => (
          <button key={text} type="button" className="cw-chip" disabled={busy} onClick={() => void send(text)}>
            {text}
          </button>
        ))}
      </div>

      <form className="cw-form" onSubmit={onSubmit}>
        <textarea
          ref={inputRef}
          className="cw-input"
          rows={1}
          placeholder={VOICE_PLACEHOLDER[voice.phase]}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          className={`cw-mic is-${voice.phase}`}
          aria-label={micLabel}
          title={micLabel}
          disabled={busy && voice.phase === "idle"}
          onClick={onMic}
        >
          {voice.phase === "idle" ? (
            <Mic size={16} />
          ) : voice.phase === "starting" || voice.phase === "transcribing" ? (
            <LoaderCircle size={16} className="cw-spin" />
          ) : (
            <Square size={14} />
          )}
        </button>
        <button type="submit" className="cw-send" aria-label="Send" disabled={busy || !draft.trim()}>
          <Send size={16} />
        </button>
      </form>
    </aside>
  );
}
