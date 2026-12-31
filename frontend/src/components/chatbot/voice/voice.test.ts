// @vitest-environment happy-dom
// Voice input: the WAV sent to the server, and how one utterance is cut from the microphone.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api";

// A stand-in for the Silero detector: the test plays its callbacks by hand.
type Options = {
  onSpeechRealStart: () => void;
  onSpeechEnd: (audio: Float32Array) => void;
  submitUserSpeechOnPause: boolean;
  preSpeechPadMs: number;
  redemptionMs: number;
  minSpeechMs: number;
  baseAssetPath: string;
};
const detector = vi.hoisted(() => ({
  options: undefined as Options | undefined,
  speaking: false,
  failWith: undefined as unknown,
  pause: vi.fn(),
  destroy: vi.fn(),
}));
vi.mock("@ricky0123/vad-web", () => ({
  MicVAD: {
    new: async (options: Options) => {
      if (detector.failWith) throw detector.failWith;
      detector.options = options;
      return {
        pause: async () => {
          detector.pause();
          // Like the real detector with submitUserSpeechOnPause: speech in progress is handed over.
          if (detector.speaking) options.onSpeechEnd(new Float32Array(16_000));
        },
        destroy: async () => detector.destroy(),
      };
    },
  },
}));

const { encodeWav } = await import("./wav");
const { listen, VOICE, VoiceError } = await import("./listen");
const { voiceErrorMessage } = await import("./useVoiceInput");

async function readBytes(blob: Blob) {
  return new DataView(await blob.arrayBuffer());
}

describe("encodeWav", () => {
  it("writes a 16 kHz mono 16-bit PCM header", async () => {
    const wav = encodeWav(new Float32Array(16_000));
    const view = await readBytes(wav);
    const text = (offset: number) => String.fromCharCode(...new Uint8Array(view.buffer, offset, 4));

    expect(wav.type).toBe("audio/wav");
    expect(wav.size).toBe(44 + 32_000);
    expect([text(0), text(8), text(12), text(36)]).toEqual(["RIFF", "WAVE", "fmt ", "data"]);
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(1); // mono
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint16(34, true)).toBe(16);
    expect(view.getUint32(40, true)).toBe(32_000);
  });

  it("scales samples to 16-bit and clips what is out of range", async () => {
    const view = await readBytes(encodeWav(Float32Array.from([0, 1, -1, 0.5, 3, -3])));
    const samples = [0, 1, 2, 3, 4, 5].map((i) => view.getInt16(44 + i * 2, true));
    expect(samples).toEqual([0, 32767, -32768, 16383, 32767, -32768]);
  });

  it("keeps the longest utterance under the server's 2 MB limit", () => {
    expect(encodeWav(new Float32Array(30 * 16_000)).size).toBeLessThan(2 * 1024 * 1024);
  });
});

describe("listen", () => {
  const events = () => ({ onReady: vi.fn(), onSpeechStart: vi.fn(), onUtterance: vi.fn(), onNothing: vi.fn() });

  beforeEach(() => {
    vi.useFakeTimers();
    detector.options = undefined;
    detector.speaking = false;
    detector.failWith = undefined;
    detector.pause.mockClear();
    detector.destroy.mockClear();
    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia: vi.fn() } });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("configures the detector with the agreed timings, served from this site", async () => {
    const on = events();
    const handle = await listen(on);

    expect(handle.mode).toBe("vad");
    expect(on.onReady).toHaveBeenCalledWith("vad");
    expect(detector.options).toMatchObject({
      preSpeechPadMs: 400,
      redemptionMs: 700,
      minSpeechMs: 300,
      submitUserSpeechOnPause: true,
      baseAssetPath: "/vad/",
    });
  });

  it("hands over one utterance as WAV when the speaker falls silent, then releases the mic", async () => {
    const on = events();
    await listen(on);
    detector.options!.onSpeechRealStart();
    detector.options!.onSpeechEnd(new Float32Array(8_000));

    expect(on.onSpeechStart).toHaveBeenCalledOnce();
    expect(on.onUtterance).toHaveBeenCalledOnce();
    const audio = on.onUtterance.mock.calls[0][0] as Blob;
    expect(audio.type).toBe("audio/wav");
    expect(audio.size).toBe(44 + 16_000);
    expect(detector.destroy).toHaveBeenCalled();

    // Anything after the first utterance is ignored.
    detector.options!.onSpeechEnd(new Float32Array(8_000));
    expect(on.onUtterance).toHaveBeenCalledOnce();
  });

  it("gives up when nobody speaks", async () => {
    const on = events();
    await listen(on);
    await vi.advanceTimersByTimeAsync(VOICE.noSpeechMs);

    expect(on.onNothing).toHaveBeenCalledOnce();
    expect(on.onUtterance).not.toHaveBeenCalled();
    expect(detector.destroy).toHaveBeenCalled();
  });

  it("cuts speech that runs past the limit and keeps what was said", async () => {
    const on = events();
    await listen(on);
    detector.options!.onSpeechRealStart();
    detector.speaking = true;
    await vi.advanceTimersByTimeAsync(VOICE.noSpeechMs); // the silence timeout no longer applies
    expect(on.onNothing).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(VOICE.maxSpeechMs - VOICE.noSpeechMs);

    expect(detector.pause).toHaveBeenCalledOnce();
    expect(on.onUtterance).toHaveBeenCalledOnce();
  });

  it("stop keeps speech in progress; cancel drops it", async () => {
    const stopped = events();
    const first = await listen(stopped);
    detector.options!.onSpeechRealStart();
    detector.speaking = true;
    first.stop();
    await vi.advanceTimersByTimeAsync(0);
    expect(stopped.onUtterance).toHaveBeenCalledOnce();

    const cancelled = events();
    const second = await listen(cancelled);
    detector.options!.onSpeechRealStart();
    second.cancel();
    detector.options!.onSpeechEnd(new Float32Array(8_000));
    await vi.advanceTimersByTimeAsync(VOICE.maxSpeechMs);
    expect(cancelled.onUtterance).not.toHaveBeenCalled();
    expect(cancelled.onNothing).not.toHaveBeenCalled();
  });

  it("reports a blocked or missing microphone instead of falling back", async () => {
    detector.failWith = Object.assign(new Error("denied"), { name: "NotAllowedError" });
    await expect(listen(events())).rejects.toMatchObject({ code: "denied" });

    detector.failWith = Object.assign(new Error("none"), { name: "NotFoundError" });
    await expect(listen(events())).rejects.toMatchObject({ code: "no-mic" });

    Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: undefined });
    await expect(listen(events())).rejects.toMatchObject({ code: "unsupported" });
  });

  it("falls back to recording until stop when the detector cannot load", async () => {
    detector.failWith = new Error("model failed to load");
    const track = { stop: vi.fn() };
    (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue({ getTracks: () => [track] });
    class FakeRecorder {
      static isTypeSupported = (type: string) => type === "audio/webm";
      state = "inactive";
      mimeType = "audio/webm";
      ondataavailable?: (event: { data: Blob }) => void;
      onstop?: () => void;
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.ondataavailable?.({ data: new Blob(["sound"], { type: this.mimeType }) });
        this.onstop?.();
      }
    }
    vi.stubGlobal("MediaRecorder", FakeRecorder);
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const on = events();
    const handle = await listen(on);
    expect(handle.mode).toBe("manual");
    expect(on.onReady).toHaveBeenCalledWith("manual");

    await vi.advanceTimersByTimeAsync(VOICE.maxSpeechMs);
    expect(on.onUtterance).toHaveBeenCalledOnce();
    expect((on.onUtterance.mock.calls[0][0] as Blob).type).toBe("audio/webm");
    expect(track.stop).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe("voiceErrorMessage", () => {
  it("explains each failure in the page's language, and passes the server's explanation through", () => {
    expect(voiceErrorMessage(new VoiceError("denied"))).toMatch(/does not allow the microphone/);
    expect(voiceErrorMessage(new VoiceError("no-mic"))).toMatch(/No microphone was found/);
    expect(voiceErrorMessage(new VoiceError("unsupported"))).toMatch(/cannot record sound/);
    expect(voiceErrorMessage(new ApiError("Too many recordings; wait a minute.", 429))).toBe("Too many recordings; wait a minute.");
    expect(voiceErrorMessage(new TypeError("Failed to fetch"))).toMatch(/Could not reach the server/);
  });
});
