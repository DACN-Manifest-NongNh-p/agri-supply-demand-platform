import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { transcribeSpeech } from "../assistantApi";
import { VoiceError } from "./errors";
import type { Listening } from "./listen";

/**
 * idle → starting (loading the detector, asking for the mic) → listening (waiting for speech) → hearing
 * → transcribing → idle. "recording" replaces listening/hearing when the detector could not load.
 */
export type VoicePhase = "idle" | "starting" | "listening" | "hearing" | "recording" | "transcribing";

export function voiceErrorMessage(error: unknown): string {
  if (error instanceof VoiceError) {
    if (error.code === "denied") return "Trình duyệt chưa cho phép dùng micro. Hãy cho phép micro cho trang này rồi thử lại.";
    if (error.code === "no-mic") return "Không tìm thấy micro trên thiết bị.";
    return "Trình duyệt này không hỗ trợ ghi âm. Hãy gõ câu hỏi.";
  }
  if (error instanceof ApiError) return error.message;
  if (error instanceof TypeError) return "Không kết nối được máy chủ. Thử lại sau.";
  return error instanceof Error ? error.message : String(error);
}

/**
 * Voice input for the chat box. The transcript goes to `onText` (the input box), never straight to the assistant:
 * the user reads it, fixes it if needed, and sends it. Status and errors go to `onNotice`.
 */
export function useVoiceInput(onText: (text: string) => void, onNotice: (text: string) => void) {
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const listening = useRef<Listening | null>(null);
  const request = useRef<AbortController | null>(null);
  // Bumped by cancel(), so callbacks from an abandoned recording do nothing.
  const generation = useRef(0);
  const callbacks = useRef({ onText, onNotice });
  useEffect(() => {
    callbacks.current = { onText, onNotice };
  });

  const transcribe = useCallback(async (audio: Blob, run: number) => {
    const controller = new AbortController();
    request.current = controller;
    setPhase("transcribing");
    try {
      const { text } = await transcribeSpeech(audio, controller.signal);
      if (run !== generation.current) return;
      if (text.trim()) callbacks.current.onText(text.trim());
      else callbacks.current.onNotice("Không nghe rõ câu hỏi. Bấm micro và nói lại.");
    } catch (error) {
      if (!controller.signal.aborted && run === generation.current) callbacks.current.onNotice(voiceErrorMessage(error));
    } finally {
      if (request.current === controller) request.current = null;
      if (run === generation.current) setPhase("idle");
    }
  }, []);

  const start = useCallback(async () => {
    if (listening.current || request.current) return;
    const run = ++generation.current;
    setPhase("starting");
    try {
      // The detector and its ONNX runtime (~0.5 MB of script) load on first use, not with the page.
      const { listen } = await import("./listen");
      const handle = await listen({
        onReady: (mode) => run === generation.current && setPhase(mode === "vad" ? "listening" : "recording"),
        onSpeechStart: () => run === generation.current && setPhase((phase) => (phase === "recording" ? phase : "hearing")),
        onUtterance: (audio) => {
          listening.current = null;
          if (run === generation.current) void transcribe(audio, run);
        },
        onNothing: () => {
          listening.current = null;
          if (run !== generation.current) return;
          setPhase("idle");
          callbacks.current.onNotice("Không nghe thấy giọng nói. Bấm micro và nói lại.");
        },
      });
      // Cancelled while the mic was being opened.
      if (run !== generation.current) handle.cancel();
      else listening.current = handle;
    } catch (error) {
      if (run !== generation.current) return;
      setPhase("idle");
      callbacks.current.onNotice(voiceErrorMessage(error));
    }
  }, [transcribe]);

  /** Finish speaking now; what was said is transcribed. */
  const stop = useCallback(() => listening.current?.stop(), []);

  /** Drop the recording or the pending transcript and release the microphone. */
  const cancel = useCallback(() => {
    generation.current++;
    listening.current?.cancel();
    listening.current = null;
    request.current?.abort();
    request.current = null;
    setPhase("idle");
  }, []);

  useEffect(() => cancel, [cancel]);

  return { phase, start, stop, cancel };
}
