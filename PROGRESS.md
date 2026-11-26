# SpeakCoach — Progress

## Built today (2026-11-24)

**backend/main.py** — FastAPI server
- `GET /health` → `{"ok": true}`
- `POST /analyze` — accepts m4a/mp3/wav/webm (≤ 2 min); transcribes with Groq
  Whisper (`whisper-large-v3-turbo`, word timestamps); grammar check via
  `openai/gpt-oss-120b` (Groq); optional `face` form field (JSON); returns:
  `transcript, words, mistakes, better_answer, words_per_minute, pauses,
  fillers, score_words, score_voice, score_presence, top_fixes`

**backend/metrics.py** — pure calculation functions
- `words_per_minute`, `find_pauses` (threshold 1.5 s), `count_fillers`
- `score_words` (0–10, −0.5 per mistake per 100 words)
- `score_voice` (0–10, pace 50% + fillers/min 30% + long pauses 20%; ideal 120–160 wpm)
- `score_presence` (0–10, eye contact 60% + smile 30% + head 10%; null if no face data)
- `top_fixes` (top 3 issues across all areas)

**backend/test_metrics.py** — 12 pytest tests for wpm, pauses, fillers

---

## Works
- Server starts: `uvicorn main:app --host 0.0.0.0 --port 8000 --reload` (from `backend/`, venv active)
- `/health` returns `{"ok":true}`
- `/analyze` with a short mp3 returns full JSON with transcript, grammar mistakes, scores
- `pytest test_metrics.py -v` passes (run from `backend/`)

## Known problems
- Grammar model (`openai/gpt-oss-120b`) is the only text model available on this Groq account —
  the typical Llama/Mixtral models are not present
- No mobile app yet — scores and report are only testable via curl

---

## Next session
- Scaffold Expo app: `npx create-expo-app@latest app --template blank-typescript`
- `app/config.ts` with `BACKEND_URL` (laptop IP, port 8000)
- One screen: record 60 s audio → POST to `/analyze` → display raw JSON result
- Test end-to-end on Android over Wi-Fi
