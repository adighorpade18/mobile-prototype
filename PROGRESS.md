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

## Built (2026-11-26) — Session 3

**app/** — Expo SDK 58, TypeScript, expo-router, expo-audio

- `app/config.ts` — single place for `BACKEND_URL` (change IP here when on different network)
- `app/store.ts` — tiny in-memory store to pass large JSON between screens
- `app/app/_layout.tsx` — Stack navigator with dark-blue header
- `app/app/index.tsx` — Home: lists 5 interview questions; tap to go to Record
- `app/app/record.tsx` — Record: asks mic permission, big Start/Stop button, 2-min timer,
  auto-stops at 2:00, POSTs m4a to `/analyze`, shows error with URL if unreachable
- `app/app/report.tsx` — Report: transcript, scores table, top fixes, raw JSON

## Works
- `npx expo start` (from `app/`) + Expo Go on Android → all three screens reachable
- End-to-end: tap question → record → upload → see transcript + scores on phone

## Known problems
- Grammar model (`openai/gpt-oss-120b`) is the only text model on this Groq account
- No camera / face metrics yet — score_presence shows "n/a" until Session 4
- Uses Expo Go (not EAS dev build) — camera will require EAS dev build in a later session

---

---

## Built (2026-11-26) — Session 4

**app/components/** — four small focused components
- `ScoreCard.tsx` — coloured score card (green ≥7, amber ≥4, red <4); tapping scrolls to the matching section; Presence shows "Coming soon" if score is null
- `MistakeTranscript.tsx` — inline highlights on each grammar mistake; tapping opens a Modal with said / better / why (English + Hindi)
- `VoiceSection.tsx` — WPM with pace label, filler-word chips, long-pause list
- `BetterAnswer.tsx` — rewritten answer text, "Record again" and "Home" buttons

**app/app/report.tsx** — full rebuild using the four components, scroll-to-section via onLayout offsets
**app/store.ts** — added saveQuestion/loadQuestion so "Record again" can replay the same question

**backend/main.py** — silence/hallucination guard before grammar check:
- no_speech_prob > 0.6 → reject
- avg_logprob < −1.0 → reject
- known Whisper hallucination phrases (e.g. "Thank you") → reject
- fewer than 4 words detected → reject
Returns HTTP 422 with a readable message; mobile shows it directly instead of generic error.

## Works
- Full end-to-end flow: question → record → upload → report with score cards, highlighted mistakes, voice stats, better answer
- Silence/noise recordings are caught on the backend and shown as a friendly message on the phone
- "Record again" returns to Record screen with the same question

## Known problems
- score_presence is always null (no camera yet) — shows "Coming soon"
- Grammar model is openai/gpt-oss-120b (only text model on this Groq account)

---

## Next session
- Add react-native-vision-camera + face-detector (needs EAS dev build)
- Show camera preview on Record screen (no video saved — only face numbers sent)
- Display eye contact % and smile % on Report screen

---

## Session 6–7 — Face tracking + refactor

### Built
- Face tracking on the Record screen (VisionCamera v5 `outputs` API + `createFaceDetectorOutput`)
- Face guide square: white = no face, amber = looking away, green = looking at camera
- Presence section on the Report (eye contact %, smile %, head movement)
- Optional "Your name" on Home, sent to Whisper prompt + LLM so Marathi names are kept

### Refactor
- backend: `config.py` (all settings, overridable in `.env`), `llm_client.py`, `speech.py`, `grammar.py`, `metrics.py`, thin `main.py`. See `.env.example`.
- app: `config.ts` (all settings), `lib/api.ts` (upload), `lib/nativeCamera.ts` (Expo Go guard), `hooks/useFaceTracker.ts`, `components/FaceGuide.tsx`
- Removed camera-test screen and unused Expo template files

### Fixed
- Camera stutter: detector output was re-created on every render, reconfiguring the camera
- Whisper forced to `language=en` to stop script switching on Indian names

## Next session
- Test face numbers on device; tune thresholds in `app/config.ts` (FACE)

---

## Session 8 - Friend test prep

### Built
- Welcome screen (`app/index.tsx`): 3 lines + Start. Old home moved to `app/home.tsx`.
- `components/ErrorBox.tsx`: friendly message + "Try again", used for every error
  (upload, silence, mic, camera permission, missing report, screen crash via ErrorBoundary).
- Upload errors: network/server -> "Try again" re-sends the same recording; silence -> record again.
- Preview APK: `eas build -p android --profile preview` (JS bundled in, no dev server).

### Known weak spots before the test
- Backend only works on the same Wi-Fi as the laptop, with the laptop on and uvicorn running.
- Laptop IP is baked into the APK; if it changes, rebuild.
- Groq free-tier rate limits can fail with several friends at once.
- Face thresholds untuned; eye contact = head angle, not real gaze.
- Grammar/Hindi explanations can still be wrong; no accounts or saved history.

## Next session
- Run the friend test; note where people get stuck.

---

## Session 9 - Progress + saved reports

### Built
- Reports saved on the phone: `app/lib/history.ts` (one JSON file, survives app restarts, max 200).
- Progress screen (`app/app/progress.tsx`, card at top of Home):
  chart of daily average Words/Voice/Presence for the last 30 days, answers count,
  filler change, "Mistakes you repeat", list of reports by day (open or delete).
- Report screen opens by id, shows the question + date, has "Delete this report".
- Backend: each mistake gets a `category` from `MISTAKE_CATEGORIES` in `backend/config.py`.
- Chart drawn with plain Views (`components/LineChart.tsx`), so no new native package / rebuild.

### Notes
- Reports recorded before Session 9 were never saved (they were in memory only).
- Settings: `HISTORY` and `PROGRESS` in `app/config.ts`.

---

## Session 10 - iOS development build prep

### Changed
- app.json iOS: bundleIdentifier `com.aditya.speakcoach`, camera / microphone (via expo-audio
  plugin) / local network texts, ATS allows plain HTTP (prototype only), deployment target 16.4
  (Expo needs 16.4; face detector's ML Kit needs 15.5).
- eas.json development profile: `ios.simulator=false`, Debug build for a real iPhone.

### Notes
- Needs a paid Apple Developer account; each iPhone must be registered (eas device:create) BEFORE the build.
- Remove NSAllowsArbitraryLoads once the backend is on https (Vercel).

## Next session
- Build + install on iPhone; test camera, face tracking and recording together on iOS.
