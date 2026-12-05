"""All backend settings in one place.

Every value can be overridden in backend/.env without touching code, e.g.
    LLM_MODEL=llama-3.3-70b-versatile
    STT_LANGUAGE=en
Restart uvicorn after editing .env.
"""

import os

from dotenv import load_dotenv

load_dotenv()


def _env(name: str, default: str) -> str:
    return os.getenv(name, default)


# ── API provider ────────────────────────────────────────────────────────────
# Any OpenAI-compatible endpoint works for API_BASE_URL (Groq by default).
API_KEY = os.getenv("GROQ_API_KEY", "")
API_BASE_URL = os.getenv("API_BASE_URL") or None  # None = Groq's default URL

# ── Speech-to-text (Whisper) ────────────────────────────────────────────────
STT_MODEL = _env("STT_MODEL", "whisper-large-v3-turbo")
# Forcing English stops Whisper switching to Devanagari or "translating" Marathi names.
STT_LANGUAGE = _env("STT_LANGUAGE", "en")
# Extra context given to Whisper. Spelled-out example names teach it how
# Indian / Marathi names are written in English letters.
STT_PROMPT_HINT = _env(
    "STT_PROMPT_HINT",
    "An Indian student answers a job interview question in English. "
    "Names may be Marathi or Hindi, for example Aditya Ghorpade, Kulkarni, "
    "Deshpande, Patil, Joshi, Pune, Nashik, COEP.",
)

# ── Grammar LLM ─────────────────────────────────────────────────────────────
LLM_MODEL = _env("LLM_MODEL", "openai/gpt-oss-120b")
LLM_TEMPERATURE = float(_env("LLM_TEMPERATURE", "0.2"))
LLM_MAX_RETRIES = int(_env("LLM_MAX_RETRIES", "1"))  # extra tries on bad JSON

# Each mistake is tagged with one of these, so the app can count repeat mistakes.
# Keep "Other" last; anything the LLM invents is turned into "Other".
MISTAKE_CATEGORIES = [
    "Missing a/an/the",
    '"Myself ..." intro',
    '"I am having" for "I have"',
    "Wrong tense",
    "Subject-verb agreement",
    "Wrong preposition",
    "Extra word (revert back, discuss about)",
    "Singular/plural",
    "Word order",
    "Other",
]

# ── Upload limits ───────────────────────────────────────────────────────────
ALLOWED_EXTENSIONS = {"m4a", "mp3", "wav", "webm"}
MAX_AUDIO_SECONDS = int(_env("MAX_AUDIO_SECONDS", "120"))
MAX_WEBM_BYTES = 10 * 1024 * 1024  # webm has no easy duration header, so cap size

# ── Silence guard ───────────────────────────────────────────────────────────
MIN_WORDS = 4
MAX_NO_SPEECH_PROB = 0.6
MIN_AVG_LOGPROB = -1.0

# ── Voice metrics ───────────────────────────────────────────────────────────
LONG_PAUSE_SECONDS = 1.5
IDEAL_WPM_MIN = 120
IDEAL_WPM_MAX = 160
FILLER_WORDS = {"um", "uh", "er", "like", "basically", "actually", "so", "matlab", "na"}
PRESENCE_LOW_SCORE = 6.0  # below this, "look at the camera" becomes a top fix
