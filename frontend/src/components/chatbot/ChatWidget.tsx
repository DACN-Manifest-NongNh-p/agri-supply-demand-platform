import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Bot, Check, Circle, Crosshair, Gauge, LoaderCircle, Mic, MousePointer2, RotateCcw, SendHorizontal, Square, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { ChatWindow } from "@/components/messages/ChatWindow";
import { ASSISTANT, closeWindow, openWindow, useChatWindows } from "@/components/messages/chatWindows";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import { AUTH_CALLBACK_PATH, isKeycloakAuthenticated } from "@/lib/keycloak";
import { cn } from "@/lib/utils";
import { historyFor, loadMessages, newMessage, resetMessages, saveMessages, suggestionsFor, type ChatMessage, type ChatSource } from "./chatStore";
import { looksLikeCommand, runCommands } from "./agent/commands";
import { clearMarkForUser, focusHandover, getAgentSpeed, hideBadges, hideCursor, setAgentSpeed, type AgentSpeed } from "./agent/cursor";
import { runAgentTurn } from "./agent/runner";
import { RichText } from "./RichText";
import { useVoiceInput, type VoicePhase } from "./voice/useVoiceInput";
import "./chatbot.css";
import { t, translated } from "@/i18n";

/** Sign-in screens have nothing for the assistant to do. */
const HIDDEN_ON = ["/login", "/signup", AUTH_CALLBACK_PATH];

/** What the input box says while the microphone is in use. */
const VOICE_PLACEHOLDER: Record<VoicePhase, string> = translated(() => ({
  idle: t("assistant.askOrDoOnPage"),
  starting: t("assistant.openingTheMicrophone"),
  listening: t("assistant.listeningSayYourQuestion"),
  hearing: t("assistant.listeningStopTalkingFinish"),
  recording: t("assistant.recordingPressWhenDone"),
  transcribing: t("assistant.turningSpeechIntoText"),
}));

/** How fast the pointer works the page; the header button steps through them. */
const SPEEDS: { id: AgentSpeed; mark: string; name: string }[] = translated(() => [
  { id: "normal", mark: "1×", name: t("assistant.speedNormal") },
  { id: "fast", mark: "2×", name: t("assistant.speedFast") },
  { id: "instant", mark: "3×", name: t("assistant.speedInstant") },
]);

/**
 * The assistant's button in the bottom-right corner, and its window beside it. The window is one of the small chat
 * windows (components/messages/chatWindows), so conversations with buyers and suppliers line up to its left.
 * Mounted once at the app root, so the conversation survives route changes.
 */
export function ChatWidget() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { shown: windows, waiting, phone } = useChatWindows();
  const [messages, setMessages] = useState<ChatMessage[]>(loadMessages);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [speed, setSpeed] = useState<AgentSpeed>(getAgentSpeed);
  const runRef = useRef<AbortController | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const hidden = HIDDEN_ON.includes(pathname);
  const shown = windows.includes(ASSISTANT) && !hidden;
  /** Messages in the conversation when it was last on screen: more than that is news. */
  const [seen, setSeen] = useState(messages.length);
  if (shown && seen !== messages.length) setSeen(messages.length);
  const unread = messages.length > seen;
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

  // Toasts share this corner: lift them above the box to write in and the round buttons.
  const covered = phone && windows.length > 0;
  const column = `${waiting.length * 3.5 + 4}rem`;
  const lift = hidden || covered ? "0px" : windows.length ? `max(min(28rem, 100svh - 9rem), ${column})` : column;
  useEffect(() => {
    document.documentElement.style.setProperty("--dock", lift);
    return () => void document.documentElement.style.removeProperty("--dock");
  }, [lift]);

  useEffect(() => {
    // Closing the window releases the microphone.
    if (!shown) cancelVoice();
  }, [shown, cancelVoice]);

  // Keep the newest message in view.
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy, shown]);

  useEffect(() => () => runRef.current?.abort(), []);

  if (hidden) return null;

  const log = (role: ChatMessage["role"], text: string, sources?: ChatSource[]) =>
    setMessages((current) => [...current, newMessage(role, text, sources)]);

  const speedIndex = SPEEDS.findIndex((item) => item.id === speed);
  const current = SPEEDS[speedIndex];
  const changeSpeed = () => {
    const next = SPEEDS[(speedIndex + 1) % SPEEDS.length].id;
    setSpeed(next);
    setAgentSpeed(next);
  };

  const logHandover = (buttonLabel: string) =>
    setMessages((list) => [...list, { ...newMessage("handover", t("assistant.checkInfoThenPress", { label: buttonLabel })), handoverLabel: buttonLabel }]);

  const locateHandover = async () => {
    // On a phone the window covers the page: close it so the button can be seen.
    if (phone) closeWindow(ASSISTANT);
    if (!(await focusHandover())) log("action", t("assistant.handoverGone"));
  };

  const send = async (text: string) => {
    const prompt = text.trim();
    if (!prompt || busy) return;
    // Taken before this question is added, so it is not sent twice.
    const history = historyFor(messages);
    log("user", prompt);
    setDraft("");
    const command = looksLikeCommand(prompt);
    if (!command && !isKeycloakAuthenticated()) {
      log("action", t("assistant.signAskAssistant"));
      return;
    }
    const run = new AbortController();
    runRef.current = run;
    setBusy(true);
    hideBadges();
    // A new question replaces whatever the last answer left for the user to press.
    clearMarkForUser();
    try {
      if (command) {
        // Typed page commands (help, read, click…) for testing the page actions.
        await runCommands(prompt, { navigate, signal: run.signal, speed }, log);
      } else {
        // The assistant may answer straight away or work the page first (agent/runner.ts).
        const planId = newMessage("plan", "").id;
        const reply = await runAgentTurn(prompt, history, { navigate, signal: run.signal, speed }, {
          onAction: (summary) => log("action", summary),
          onNarration: (text) => log("action", text),
          onHandover: logHandover,
          onPlan: (steps, current) => {
            if (!steps.length) return;
            setMessages((list) =>
              list.some((message) => message.id === planId)
                ? list.map((message) => (message.id === planId ? { ...message, plan: { steps, current } } : message))
                : [...list, { id: planId, role: "plan", text: "", plan: { steps, current } }],
            );
          },
        });
        log("assistant", reply.answer, reply.sources);
      }
    } catch (error) {
      if (run.signal.aborted) return;
      // Errors are status lines, not answers, so they never go back to the model as history.
      if (error instanceof ApiError) log("action", error.message);
      else if (error instanceof TypeError) log("action", t("assistant.couldNotReachServerTryAgain"));
      else log(command ? "assistant" : "action", error instanceof Error ? error.message : String(error));
    } finally {
      if (runRef.current === run) runRef.current = null;
      setBusy(false);
      hideCursor();
    }
  };

  const onMic = () => {
    if (voice.phase === "idle") {
      if (!isKeycloakAuthenticated()) log("action", t("assistant.signAskAssistantVoice"));
      else void voice.start();
    } else if (voice.phase === "listening" || voice.phase === "hearing" || voice.phase === "recording") voice.stop();
    else voice.cancel();
  };
  const micLabel =
    voice.phase === "idle" ? t("assistant.sayYourQuestion") : voice.phase === "starting" || voice.phase === "transcribing" ? t("common.cancel") : t("assistant.stopRecording");

  const stop = () => {
    runRef.current?.abort();
    log("action", t("assistant.stopped"));
  };

  const clear = () => {
    runRef.current?.abort();
    hideBadges();
    clearMarkForUser();
    setMessages(resetMessages());
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    send(draft);
  };

  // Enter sends, Shift+Enter starts a new line.
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(draft);
    }
  };

  const listening = voice.phase === "listening" || voice.phase === "hearing" || voice.phase === "recording";

  return (
    <>
      {shown && (
        <ChatWindow
          id={ASSISTANT}
          data-react-aria-top-layer="true" // Keeps the assistant usable while one of the page's dialogs is open.
          className="cw-panel fixed right-19 bottom-0 z-100 max-md:inset-0"
          label={t("assistant.assistant")}
          face={
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-lime text-lime-foreground">
              <Bot className="size-5" />
            </span>
          }
          title={t("assistant.farmoraAssistant")}
          sub={<p className="truncate text-xs text-muted-foreground">{busy ? t("assistant.working") : t("assistant.automaticAnswersWrong")}</p>}
          tools={
            <>
              {busy && (
                <Button variant="ghost" size={phone ? "icon" : "icon-sm"} className="text-destructive" aria-label={t("assistant.stop")} title={t("assistant.stop")} onClick={stop}>
                  <Square />
                </Button>
              )}
              <Button variant="ghost" size={phone ? "default" : "sm"} className="px-2 tabular-nums" aria-label={t("assistant.pointerSpeed", { speed: current.name })} title={t("assistant.pointerSpeed", { speed: current.name })} onClick={changeSpeed}>
                <Gauge />
                {current.mark}
              </Button>
              <Button variant="ghost" size={phone ? "icon" : "icon-sm"} aria-label={t("assistant.clearChat")} title={t("assistant.clearChat")} disabled={messages.length === 1} onClick={clear}>
                <RotateCcw />
              </Button>
            </>
          }
        >
          <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overscroll-contain p-3 *:first:mt-auto" ref={listRef} aria-live="polite">
            {messages.map((message) => (
              <Line key={message.id} message={message} onLocate={() => void locateHandover()} />
            ))}
            {busy && (
              <p className="flex w-fit gap-1 rounded-lg bg-muted px-3 py-3.5">
                <span className="sr-only">{t("assistant.assistantIsTyping")}</span>
                {[0, 150, 300].map((delay) => (
                  <span key={delay} aria-hidden style={{ animationDelay: `${delay}ms` }} className="size-1.5 rounded-full bg-muted-foreground motion-safe:animate-bounce" />
                ))}
              </p>
            )}
            {!busy && (
              <ul aria-label={t("assistant.suggestedQuestions")} className="mt-2 flex flex-col items-start gap-1.5">
                {suggestionsFor(pathname)
                  .filter((text) => !messages.some((message) => message.role === "user" && message.text === text))
                  .map((text) => (
                    <li key={text}>
                      <button type="button" onClick={() => send(text)} className="rounded-lg border bg-card px-3 py-1.5 text-left text-sm font-medium text-primary outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/60 max-md:py-2.5">
                        {text}
                      </button>
                    </li>
                  ))}
              </ul>
            )}
          </div>

          <form className="flex items-end gap-1.5 border-t p-2.5" onSubmit={onSubmit}>
            <Textarea
              ref={inputRef}
              className="max-h-32 min-h-control"
              rows={1}
              aria-label={t("assistant.questionForTheAssistant")}
              placeholder={VOICE_PLACEHOLDER[voice.phase]}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onKeyDown}
            />
            <Button
              type="button"
              size="icon"
              variant="outline"
              className={cn(listening && "border-destructive bg-destructive-soft text-destructive", voice.phase === "hearing" && "motion-safe:animate-pulse")}
              aria-label={micLabel}
              title={micLabel}
              disabled={busy && voice.phase === "idle"}
              onClick={onMic}
            >
              {voice.phase === "idle" ? <Mic /> : listening ? <Square /> : <LoaderCircle className="animate-spin" />}
            </Button>
            <Button type="submit" size="icon" aria-label={t("common.send")} disabled={busy || !draft.trim()}>
              <SendHorizontal />
            </Button>
          </form>
        </ChatWindow>
      )}
      {!covered && (
        <button
          type="button"
          data-react-aria-top-layer="true"
          title={t("assistant.assistant")}
          aria-label={shown ? t("assistant.closeAssistant") : unread ? t("assistant.openAssistantNewAnswer") : t("assistant.openAssistant")}
          aria-expanded={shown}
          onClick={() => (shown ? closeWindow(ASSISTANT) : openWindow(ASSISTANT))}
          className="cw-bubble fixed right-4 bottom-[calc(1rem+var(--bottom-menu,0px))] z-100 grid size-12 place-items-center rounded-full bg-lime text-lime-foreground shadow-md ring-2 ring-card outline-none hover:bg-[color-mix(in_oklab,var(--lime),white_20%)] focus-visible:ring-3 focus-visible:ring-ring"
        >
          {shown ? <X className="size-5" /> : <Bot className="size-6" />}
          {unread && <span className="absolute top-0 right-0 size-3 rounded-full bg-mango ring-2 ring-card" />}
        </button>
      )}
    </>
  );
}

/** One line of the conversation: a question, an answer with its sources, the steps of a task, a button left to press, or a note on what was done. */
function Line({ message, onLocate }: { message: ChatMessage; onLocate: () => void }) {
  if (message.role === "handover") {
    return (
      <div role="status" className="flex flex-col items-start gap-2 rounded-lg border bg-tint p-3">
        <p className="font-semibold wrap-anywhere">{t("assistant.yourTurn", { label: message.handoverLabel ?? t("common.confirm") })}</p>
        <p className="text-sm text-muted-foreground">{t("assistant.reviewHighlighted")}</p>
        <Button variant="outline" size="sm" onClick={onLocate}>
          <Crosshair />
          {t("assistant.showAgain")}
        </Button>
      </div>
    );
  }
  if (message.role === "plan" && message.plan) {
    const { steps, current } = message.plan;
    return (
      <ol className="flex flex-col gap-1.5 rounded-lg border p-3 text-sm" aria-label={t("assistant.planOfSteps")}>
        {steps.map((step, index) => {
          const now = index + 1 === current;
          return (
            <li key={index} className={cn("flex items-start gap-2", now ? "font-semibold" : "text-muted-foreground")}>
              {index + 1 < current ? <Check className="mt-0.5 size-3.5 shrink-0 text-success" /> : now ? <LoaderCircle className="mt-0.5 size-3.5 shrink-0 animate-spin" /> : <Circle className="mt-0.5 size-3.5 shrink-0" />}
              <span>{step}</span>
            </li>
          );
        })}
      </ol>
    );
  }
  if (message.role === "action") {
    return (
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <MousePointer2 className="mt-0.5 size-3 shrink-0" />
        <span className="min-w-0 wrap-anywhere">{message.text}</span>
      </p>
    );
  }
  if (message.role === "user") return <p className="max-w-4/5 self-end rounded-lg bg-primary px-3 py-2 wrap-anywhere whitespace-pre-wrap text-primary-foreground">{message.text}</p>;
  return (
    <div className="cw-answer max-w-[90%] self-start rounded-lg bg-muted px-3 py-2 wrap-anywhere">
      <RichText text={message.text} />
      {message.sources && (
        <details className="mt-2 border-t pt-1.5 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-semibold text-primary">{t("assistant.sources", { sources: message.sources.length })}</summary>
          <ol className="mt-1.5 list-decimal pl-5">
            {message.sources.map((source) => (
              <li key={source.n} value={source.n} title={source.text}>
                {source.headingPath}
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  );
}
