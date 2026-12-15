export type VoiceErrorCode = "denied" | "no-mic" | "unsupported";

/** Why the microphone cannot be used. Kept apart from listen.ts so the speech detector loads only when needed. */
export class VoiceError extends Error {
  readonly code: VoiceErrorCode;

  constructor(code: VoiceErrorCode, cause?: unknown) {
    super(code, { cause });
    this.code = code;
  }
}
