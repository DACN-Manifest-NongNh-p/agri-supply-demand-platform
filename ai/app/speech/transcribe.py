"""Speech to text with a local Whisper model (faster-whisper).

Audio never leaves the service and nothing is stored: the bytes are decoded in memory, transcribed and dropped.
The browser has already cut the recording to one utterance (voice activity detection), so this module only
checks the length and transcribes it.
"""
import io
import logging
import threading
import time
from dataclasses import dataclass
from functools import lru_cache

from app.config import get_settings

log = logging.getLogger(__name__)

SAMPLE_RATE = 16_000
# Shorter than this is a click or a breath, not a question.
MIN_SECONDS = 0.3
# Words of the domain that Whisper would otherwise misspell; given as context, not as text to repeat.
DOMAIN_PROMPT = (
    "Farmora, nông sản, nông hộ, hợp tác xã, lô hàng, giữ hàng, đặt cọc, đấu giá, đặt hàng trước, "
    "VietGAP, GlobalGAP, hữu cơ, xe lạnh, nghiệm thu, điểm uy tín, Điều phối viên."
)


class TranscribeError(ValueError):
    """The audio cannot be used: unreadable, too short or too long."""


@dataclass
class Transcript:
    text: str
    duration_s: float
    ms: float
    model: str


class WhisperTranscriber:
    def __init__(self, model_name: str, compute_type: str = "int8", max_seconds: float = 30.0):
        self.model_name = model_name
        self.compute_type = compute_type
        self.max_seconds = max_seconds
        self._model = None
        self._lock = threading.Lock()

    @property
    def model(self):
        # Initial model in first time
        # Loaded on first use (downloaded once into the Hugging Face cache), then kept for every request.
        with self._lock:
            if self._model is None:
                from faster_whisper import WhisperModel

                log.info("Loading speech model %s (%s)", self.model_name, self.compute_type)
                self._model = WhisperModel(self.model_name, device="cpu", compute_type=self.compute_type)
        return self._model

    def decode(self, audio: bytes):
        """16 kHz mono samples from WAV, WebM or Ogg bytes."""
        from faster_whisper.audio import decode_audio

        try:
            samples = decode_audio(io.BytesIO(audio), sampling_rate=SAMPLE_RATE)
        except Exception as error:  # PyAV raises several error types for unreadable input
            raise TranscribeError("The audio could not be read.") from error
        duration = len(samples) / SAMPLE_RATE
        if duration < MIN_SECONDS:
            raise TranscribeError("The recording is too short.")
        if duration > self.max_seconds:
            raise TranscribeError(f"The recording is longer than {self.max_seconds:g} seconds.")
        return samples, duration

    def transcribe(self, audio: bytes) -> Transcript:
        started = time.perf_counter()
        samples, duration = self.decode(audio)
        segments, _ = self.model.transcribe(samples, language="vi", initial_prompt=DOMAIN_PROMPT, beam_size=5)
        text = " ".join(segment.text.strip() for segment in segments).strip()
        ms = (time.perf_counter() - started) * 1000
        # Length and timing only: what the user said is not logged.
        log.info("Transcribed %.1f s of audio in %.0f ms", duration, ms)
        return Transcript(text=text, duration_s=round(duration, 2), ms=round(ms), model=self.model_name)


@lru_cache
def get_transcriber() -> WhisperTranscriber:
    settings = get_settings()
    return WhisperTranscriber(settings.stt_model, settings.stt_compute_type, settings.stt_max_seconds)
