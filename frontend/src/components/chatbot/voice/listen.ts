// Records one spoken question from the microphone.
//
// Normally the Silero speech detector (VAD) runs in the browser on 32 ms frames: it keeps the last 400 ms before speech
// starts (so the first syllable is not cut), and ends the utterance after 700 ms of silence. The user can also press
// stop at any time. If the detector cannot load (old browser, model blocked), a plain recorder takes over and the user
// presses stop when done. Either way only one utterance is recorded, then the microphone is released.
import { MicVAD } from "@ricky0123/vad-web";
import { VoiceError } from "./errors";
import { encodeWav } from "./wav";

export { VoiceError };

export const VOICE = {
  preSpeechPadMs: 400,
  redemptionMs: 700,
  /** Shorter bursts (a cough, a click) are not speech. */
  minSpeechMs: 300,
  /** The server accepts 30 s; the 400 ms kept before speech is counted in that. */
  maxSpeechMs: 29_000,
  /** Give up if nobody speaks after pressing the mic. */
  noSpeechMs: 8_000,
};

export type VoiceMode = "vad" | "manual";

export type VoiceEvents = {
  /** The microphone is on; in "manual" mode the user must press stop. */
  onReady?: (mode: VoiceMode) => void;
  onSpeechStart?: () => void;
  /** One finished utterance: WAV from the detector, or what the recorder made (WebM, Ogg or MP4). */
  onUtterance: (audio: Blob) => void;
  /** Stopped, by the user or the silence timeout, before any speech. */
  onNothing: () => void;
};

export type Listening = {
  mode: VoiceMode;
  /** Finish now: speech so far is kept and sent to onUtterance. */
  stop: () => void;
  /** Drop everything and release the microphone. */
  cancel: () => void;
};


/** Errors from getUserMedia that a fallback cannot fix. */
function micError(error: unknown): VoiceError | null {
  const name = (error as { name?: string } | null)?.name;
  if (name === "NotAllowedError" || name === "SecurityError") return new VoiceError("denied", error);
  if (name === "NotFoundError" || name === "OverconstrainedError") return new VoiceError("no-mic", error);
  return null;
}

/** Starts listening. Rejects with a VoiceError when the microphone cannot be used at all. */
export async function listen(events: VoiceEvents): Promise<Listening> {
  if (!navigator.mediaDevices?.getUserMedia) throw new VoiceError("unsupported");
  try {
    return await listenWithDetector(events);
  } catch (error) {
    const fatal = micError(error);
    if (fatal) throw fatal;
    console.warn("Speech detector unavailable; recording until the user presses stop.", error);
    return listenUntilStopped(events);
  }
}

async function listenWithDetector(events: VoiceEvents): Promise<Listening> {
  let finished = false;
  // Filled in as listening goes on; the detector's callbacks may run before MicVAD.new returns.
  const live: { vad?: MicVAD; noSpeech?: ReturnType<typeof setTimeout>; tooLong?: ReturnType<typeof setTimeout> } = {};

  const release = () => {
    clearTimeout(live.noSpeech);
    clearTimeout(live.tooLong);
    void live.vad?.destroy();
  };
  const finish = (audio?: Float32Array) => {
    if (finished) return;
    finished = true;
    release();
    if (audio) events.onUtterance(encodeWav(audio));
    else events.onNothing();
  };
  const stop = async () => {
    if (finished || !live.vad) return;
    // Pausing hands over speech in progress (submitUserSpeechOnPause), which calls finish(audio).
    await live.vad.pause();
    finish();
  };

  const assets = `${import.meta.env.BASE_URL}vad/`;
  live.vad = await MicVAD.new({
    model: "v5",
    baseAssetPath: assets,
    onnxWASMBasePath: assets,
    preSpeechPadMs: VOICE.preSpeechPadMs,
    redemptionMs: VOICE.redemptionMs,
    minSpeechMs: VOICE.minSpeechMs,
    submitUserSpeechOnPause: true,
    onSpeechRealStart: () => {
      if (finished) return;
      clearTimeout(live.noSpeech);
      events.onSpeechStart?.();
      live.tooLong = setTimeout(() => void stop(), VOICE.maxSpeechMs);
    },
    onSpeechEnd: (audio) => finish(audio),
  });
  // An utterance may already have ended while the detector was starting.
  if (!finished) {
    live.noSpeech = setTimeout(() => void stop(), VOICE.noSpeechMs);
    events.onReady?.("vad");
  }

  return {
    mode: "vad",
    stop: () => void stop(),
    cancel: () => {
      finished = true;
      release();
    },
  };
}

const RECORDER_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"];

async function listenUntilStopped(events: VoiceEvents): Promise<Listening> {
  if (typeof MediaRecorder === "undefined") throw new VoiceError("unsupported");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
  } catch (error) {
    throw micError(error) ?? new VoiceError("unsupported", error);
  }
  const mimeType = RECORDER_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks: Blob[] = [];
  let cancelled = false;

  const release = () => {
    clearTimeout(tooLong);
    stream.getTracks().forEach((track) => track.stop());
  };
  recorder.ondataavailable = (event) => {
    if (event.data.size) chunks.push(event.data);
  };
  recorder.onstop = () => {
    release();
    if (cancelled) return;
    if (chunks.length) events.onUtterance(new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" }));
    else events.onNothing();
  };
  const stop = () => {
    if (recorder.state !== "inactive") recorder.stop();
  };
  const tooLong = setTimeout(stop, VOICE.maxSpeechMs);

  recorder.start();
  events.onReady?.("manual");
  events.onSpeechStart?.();
  return {
    mode: "manual",
    stop,
    cancel: () => {
      cancelled = true;
      stop();
      release();
    },
  };
}
