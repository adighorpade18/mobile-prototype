"""SpeakCoach backend — accepts an audio file, returns a grammar report."""

import json
import os
from io import BytesIO
from typing import Optional

import mutagen
from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from groq import Groq
from pydantic import BaseModel, ValidationError

from metrics import (
    count_fillers,
    find_pauses,
    score_presence,
    score_voice,
    score_words,
    top_fixes,
    words_per_minute,
)

# ── 1. Env & Groq client ────────────────────────────────────────────────────
load_dotenv()
_key = os.getenv("GROQ_API_KEY")
if not _key:
    raise RuntimeError("GROQ_API_KEY is not set — add it to backend/.env and restart.")
client = Groq(api_key=_key)

# ── 2. Pydantic models ───────────────────────────────────────────────────────
class Mistake(BaseModel):
    said: str        # exact words the student used
    better: str      # corrected phrasing
    why: str         # one-sentence English reason
    why_hindi: str   # one-sentence Hindi reason


class AnalysisResult(BaseModel):
    mistakes: list[Mistake]
    better_answer: str


class WordTimestamp(BaseModel):
    word: str
    start: float
    end: float


class PauseInfo(BaseModel):
    start: float     # seconds from recording start
    duration: float  # pause length in seconds


class ScoreInfo(BaseModel):
    value: float | None   # 0–10, or null if data unavailable
    how: str | None       # one-line explanation of how it was calculated


class AnalyzeResponse(BaseModel):
    transcript: str
    words: list[WordTimestamp]
    mistakes: list[Mistake]
    better_answer: str
    words_per_minute: float
    pauses: list[PauseInfo]
    fillers: dict[str, int]
    score_words: ScoreInfo
    score_voice: ScoreInfo
    score_presence: ScoreInfo
    top_fixes: list[str]


# ── 3. App ───────────────────────────────────────────────────────────────────
app = FastAPI(title="SpeakCoach")

_ALLOWED = {"m4a", "mp3", "wav", "webm"}
_MAX_SECONDS = 120
_MAX_BYTES_WEBM = 10 * 1024 * 1024  # 10 MB proxy for webm (no easy header parse)


# ── 4. Health ────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"ok": True}


# ── 5. Duration guard ────────────────────────────────────────────────────────
def _check_duration(data: bytes, ext: str) -> None:
    """Raise HTTP 400 if the audio is longer than 2 minutes."""
    if ext == "webm":
        if len(data) > _MAX_BYTES_WEBM:
            raise HTTPException(400, "Audio must be under 2 minutes")
        return
    try:
        audio = mutagen.File(BytesIO(data))
        if audio is not None and audio.info.length > _MAX_SECONDS:
            raise HTTPException(400, "Audio must be under 2 minutes")
    except HTTPException:
        raise
    except Exception:
        pass  # if mutagen can't parse it, let Groq surface the real error


# ── 6. LLM grammar check (one retry on bad JSON) ─────────────────────────────
_SYSTEM = """\
You are an English speaking coach for Indian students preparing for job interviews.
Find grammar or phrasing mistakes typical in Indian English, such as:
- "Myself Rahul" → "My name is Rahul" or "I am Rahul"
- "I am having" → "I have"
- "revert back" → "reply" or "respond"
- "passed out" (meaning graduated) → "graduated"
- "do the needful" → "do what is needed"
- "prepone" → "move to an earlier time"
- doubled prepositions: "discuss about" → "discuss", "return back" → "return"
- missing articles: "I joined company" → "I joined a company"

Return ONLY this JSON — no extra text before or after:
{
  "mistakes": [
    {
      "said": "exact words the speaker used",
      "better": "correct phrasing",
      "why": "one short English sentence",
      "why_hindi": "one short Hindi sentence"
    }
  ],
  "better_answer": "full rewritten answer with all mistakes fixed"
}
If there are no mistakes, return an empty mistakes array."""


def _check_grammar(transcript: str) -> AnalysisResult:
    messages = [
        {"role": "system", "content": _SYSTEM},
        {"role": "user", "content": f"Transcript:\n{transcript}"},
    ]

    for attempt in range(2):
        try:
            resp = client.chat.completions.create(
                model="openai/gpt-oss-120b",
                messages=messages,
                response_format={"type": "json_object"},
                temperature=0.2,
            )
        except Exception as e:
            raise HTTPException(502, f"Grammar check failed: {e}")

        raw = resp.choices[0].message.content
        try:
            return AnalysisResult(**json.loads(raw))
        except (ValidationError, json.JSONDecodeError, TypeError):
            if attempt == 0:
                messages += [
                    {"role": "assistant", "content": raw},
                    {"role": "user", "content": "That was not valid JSON. Return ONLY the JSON object, nothing else."},
                ]

    raise HTTPException(502, "LLM returned invalid JSON after retry")


# ── 7. POST /analyze ─────────────────────────────────────────────────────────
@app.post("/analyze", response_model=AnalyzeResponse)
async def analyze(
    file: UploadFile = File(...),
    face: Optional[str] = Form(None),  # optional JSON: eye_contact_pct, smile_pct, head_movement
):
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if ext not in _ALLOWED:
        raise HTTPException(400, f"Unsupported file type '.{ext}'. Use m4a, mp3, wav, or webm.")

    data = await file.read()
    _check_duration(data, ext)

    # Parse optional face data
    face_data: Optional[dict] = None
    if face:
        try:
            face_data = json.loads(face)
        except json.JSONDecodeError:
            raise HTTPException(400, "face field must be valid JSON")

    # Transcribe with Groq Whisper (word timestamps)
    try:
        tx = client.audio.transcriptions.create(
            file=(file.filename, data, f"audio/{ext}"),
            model="whisper-large-v3-turbo",
            response_format="verbose_json",
            timestamp_granularities=["word"],
        )
    except Exception as e:
        raise HTTPException(502, f"Transcription failed: {e}")

    raw_words = [
        {"word": w["word"], "start": w["start"], "end": w["end"]}
        for w in (tx.words or [])
    ]

    result = _check_grammar(tx.text)

    # Calculate all metrics
    wpm = words_per_minute(raw_words)
    pauses_raw = find_pauses(raw_words)
    fillers = count_fillers(raw_words)
    total_fillers = sum(fillers.values())
    speech_minutes = (
        (raw_words[-1]["end"] - raw_words[0]["start"]) / 60
        if len(raw_words) >= 2 else 0.0
    )

    s_words_val, s_words_how = score_words(len(result.mistakes), len(raw_words))
    s_voice_val, s_voice_how = score_voice(wpm, total_fillers, len(pauses_raw), speech_minutes)
    s_pres_val, s_pres_how = score_presence(face_data)

    fixes = top_fixes(
        [m.model_dump() for m in result.mistakes],
        wpm, fillers, pauses_raw, s_pres_val,
    )

    return AnalyzeResponse(
        transcript=tx.text,
        words=[WordTimestamp(**w) for w in raw_words],
        mistakes=result.mistakes,
        better_answer=result.better_answer,
        words_per_minute=round(wpm, 1),
        pauses=[PauseInfo(**p) for p in pauses_raw],
        fillers=fillers,
        score_words=ScoreInfo(value=s_words_val, how=s_words_how),
        score_voice=ScoreInfo(value=s_voice_val, how=s_voice_how),
        score_presence=ScoreInfo(value=s_pres_val, how=s_pres_how),
        top_fixes=fixes,
    )
