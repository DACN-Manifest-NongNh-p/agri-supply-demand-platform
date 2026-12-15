"""POST /transcribe and the audio checks of app/speech. The Whisper model itself is replaced by a fake,
so these tests run without downloading it.

    cd ai && .venv/bin/python -m pytest tests
"""
import io
import wave

import pytest
from fastapi.testclient import TestClient

import app.main as main
from app.speech.transcribe import TranscribeError, Transcript, WhisperTranscriber


def wav(seconds: float, rate: int = 16_000) -> bytes:
    """Silent mono 16-bit WAV of the given length."""
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as out:
        out.setnchannels(1)
        out.setsampwidth(2)
        out.setframerate(rate)
        out.writeframes(b"\x00\x00" * int(seconds * rate))
    return buffer.getvalue()


class FakeTranscriber:
    def __init__(self, result=None, error=None):
        self.result, self.error, self.calls = result, error, 0

    def transcribe(self, audio: bytes) -> Transcript:
        self.calls += 1
        if self.error:
            raise self.error
        return self.result


@pytest.fixture
def client(monkeypatch):
    # The real service starts auto-ingest on start-up; the endpoint under test does not need it.
    monkeypatch.setattr(main.startup, "start_auto_ingest", lambda: None)
    with TestClient(main.app) as test_client:
        yield test_client


def test_returns_the_text_of_the_recording(client, monkeypatch):
    fake = FakeTranscriber(Transcript(text="Đặt cọc bao nhiêu?", duration_s=2.0, ms=850, model="small"))
    monkeypatch.setattr(main, "get_transcriber", lambda: fake)

    response = client.post("/transcribe", files={"audio": ("q.wav", wav(2.0), "audio/wav")})

    assert response.status_code == 200
    assert response.json() == {"text": "Đặt cọc bao nhiêu?", "duration_s": 2.0, "ms": 850, "model": "small"}
    assert fake.calls == 1


def test_unusable_audio_is_reported_as_422(client, monkeypatch):
    monkeypatch.setattr(main, "get_transcriber", lambda: FakeTranscriber(error=TranscribeError("The recording is too short.")))

    response = client.post("/transcribe", files={"audio": ("q.wav", wav(0.1), "audio/wav")})

    assert response.status_code == 422
    assert "too short" in response.json()["detail"]


def test_a_recording_over_the_size_limit_is_refused_before_transcription(client, monkeypatch):
    fake = FakeTranscriber(Transcript(text="x", duration_s=1.0, ms=1, model="small"))
    monkeypatch.setattr(main, "get_transcriber", lambda: fake)

    response = client.post("/transcribe", files={"audio": ("big.wav", b"\x00" * (main.MAX_AUDIO_BYTES + 1), "audio/wav")})

    assert response.status_code == 413
    assert fake.calls == 0


def test_a_request_without_audio_is_rejected(client):
    assert client.post("/transcribe").status_code == 422


# Audio checks, on real WAV bytes (no model is loaded by decode()).

def test_decode_measures_the_duration():
    _, duration = WhisperTranscriber("small").decode(wav(2.5))
    assert duration == pytest.approx(2.5, abs=0.01)


@pytest.mark.parametrize("seconds, message", [(0.1, "too short"), (31.0, "longer than 30")])
def test_decode_rejects_recordings_that_are_too_short_or_too_long(seconds, message):
    with pytest.raises(TranscribeError, match=message):
        WhisperTranscriber("small", max_seconds=30).decode(wav(seconds))


def test_decode_rejects_bytes_that_are_not_audio():
    with pytest.raises(TranscribeError, match="could not be read"):
        WhisperTranscriber("small").decode(b"not an audio file")
