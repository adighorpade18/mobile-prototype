"""SpeakCoach backend — POST an audio answer, get one full report back.

Flow: check file -> Whisper transcript -> silence guard -> LLM grammar -> metrics.
Settings live in config.py (override them in .env).
"""

import json
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from pydantic import BaseModel

import config
import metrics
from grammar import Mistake, check_grammar
from speech import build_prompt, check_duration, silence_error, transcribe


# ── Response shape ───────────────────────────────────────────────────────────
class WordTimestamp(BaseModel):
    word: str
    start: float
    end: float


class PauseInfo(BaseModel):
    start: float     # seconds from recording start
    duration: float  # pause length in seconds


class ScoreInfo(BaseModel):
    value: float | None   # 0–10, or null if data unavailable
    how: str | None       # one-line explanation of the score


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
    # Face numbers measured on the phone, echoed back for the report screen.
    eye_contact_pct: Optional[int] = None
    smile_pct: Optional[int] = None
    head_movement: Optional[str] = None


app = FastAPI(title="SpeakCoach")


@app.get("/health")
def health():
    return {"ok": True, "stt_model": config.STT_MODEL, "llm_model": config.LLM_MODEL}


@app.post("/analyze", response_model=AnalyzeResponse)
async def analyze(
    file: UploadFile = File(...),
    question: str = Form(""),          # interview question, used as Whisper context
    name: str = Form(""),              # student's name, so Whisper/LLM spell it right
    face: Optional[str] = Form(None),  # JSON: eye_contact_pct, smile_pct, head_movement
):
    # 1. Validate the upload
    ext = (file.filename or "").rsplit(".", 1)[-1].lower()
    if ext not in config.ALLOWED_EXTENSIONS:
        raise HTTPException(400, f"Unsupported file type '.{ext}'.")
    data = await file.read()
    check_duration(data, ext)
    face_data = _parse_face(face)
    name = name.strip()

    # 2. Speech to text
    tx = transcribe(data, file.filename, ext, build_prompt(question, name))
    if err := silence_error(tx):
        raise HTTPException(422, err)
    words = [{"word": w["word"], "start": w["start"], "end": w["end"]} for w in tx.words or []]

    # 3. Grammar
    grammar = check_grammar(tx.text, name)

    # 4. Metrics + scores
    wpm = metrics.words_per_minute(words)
    pauses = metrics.find_pauses(words)
    fillers = metrics.count_fillers(words)
    speech_minutes = (words[-1]["end"] - words[0]["start"]) / 60 if len(words) >= 2 else 0.0

    s_words = metrics.score_words(len(grammar.mistakes), len(words))
    s_voice = metrics.score_voice(wpm, sum(fillers.values()), len(pauses), speech_minutes)
    s_presence = metrics.score_presence(face_data)
    fixes = metrics.top_fixes(
        [m.model_dump() for m in grammar.mistakes], wpm, fillers, pauses, s_presence[0],
    )

    face_data = face_data or {}
    return AnalyzeResponse(
        transcript=tx.text,
        words=[WordTimestamp(**w) for w in words],
        mistakes=grammar.mistakes,
        better_answer=grammar.better_answer,
        words_per_minute=round(wpm, 1),
        pauses=[PauseInfo(**p) for p in pauses],
        fillers=fillers,
        score_words=ScoreInfo(value=s_words[0], how=s_words[1]),
        score_voice=ScoreInfo(value=s_voice[0], how=s_voice[1]),
        score_presence=ScoreInfo(value=s_presence[0], how=s_presence[1]),
        top_fixes=fixes,
        eye_contact_pct=face_data.get("eye_contact_pct"),
        smile_pct=face_data.get("smile_pct"),
        head_movement=face_data.get("head_movement"),
    )


def _parse_face(face: Optional[str]) -> Optional[dict]:
    if not face:
        return None
    try:
        return json.loads(face)
    except json.JSONDecodeError:
        raise HTTPException(400, "face field must be valid JSON")
