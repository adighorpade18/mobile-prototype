"""Speech-to-text with Whisper, plus a guard against silent / hallucinated audio."""

from io import BytesIO

import mutagen
from fastapi import HTTPException

import config
from llm_client import client

# Whisper invents these phrases when it hears only silence or noise.
_HALLUCINATIONS = {
    "", ".", "..", "...", "you", "bye", "bye bye", "ok", "okay", "hmm", "um",
    "thank you", "thanks", "thank you so much", "thank you very much",
    "thank you for watching", "thanks for watching",
    "subtitles by the amara.org community",
}


def check_duration(data: bytes, ext: str) -> None:
    """Raise HTTP 400 if the audio is longer than the configured limit."""
    too_long = HTTPException(400, f"Audio must be under {config.MAX_AUDIO_SECONDS // 60} minutes")
    if ext == "webm":
        if len(data) > config.MAX_WEBM_BYTES:
            raise too_long
        return
    try:
        audio = mutagen.File(BytesIO(data))
    except Exception:
        return  # unreadable header — let Whisper report the real problem
    if audio is not None and audio.info.length > config.MAX_AUDIO_SECONDS:
        raise too_long


def build_prompt(question: str, name: str) -> str:
    """Context for Whisper: general hint + the student's name + the question."""
    parts = [config.STT_PROMPT_HINT]
    if name:
        parts.append(f"The speaker's name is {name}.")
    if question:
        parts.append(f"Question: {question}")
    return " ".join(parts)


def transcribe(data: bytes, filename: str, ext: str, prompt: str):
    """Return Whisper's verbose_json result (text, segments, word timestamps)."""
    try:
        return client.audio.transcriptions.create(
            file=(filename, data, f"audio/{ext}"),
            model=config.STT_MODEL,
            language=config.STT_LANGUAGE,
            response_format="verbose_json",
            timestamp_granularities=["word"],
            prompt=prompt,
        )
    except Exception as e:
        raise HTTPException(502, f"Transcription failed: {e}")


def silence_error(tx) -> str | None:
    """Return a user-facing message if the audio has no real speech, else None."""
    text = (tx.text or "").strip()
    if not text:
        return "No speech detected. Please record yourself speaking."

    if text.lower().strip(".,!? ") in _HALLUCINATIONS:
        return "No clear speech detected. Speak closer to the microphone and try again."

    segments = getattr(tx, "segments", None) or []
    if segments:
        def avg(key: str) -> float:
            vals = [s[key] if isinstance(s, dict) else getattr(s, key, 0) for s in segments]
            return sum(vals) / len(vals)

        if avg("no_speech_prob") > config.MAX_NO_SPEECH_PROB:
            return "No speech detected (mostly silence). Please try again."
        if avg("avg_logprob") < config.MIN_AVG_LOGPROB:
            return "Audio quality too low. Please speak clearly and try again."

    if len(tx.words or []) < config.MIN_WORDS:
        return "Too few words detected. Please record at least a couple of sentences."

    return None
