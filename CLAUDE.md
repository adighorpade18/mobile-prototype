# SpeakCoach mobile prototype
A throwaway prototype on Windows, built in about 8 short sessions.
Goal: a native app (Android first, iOS later) where a student records a 1-minute
spoken interview answer and sees one report: grammar mistakes with fixes and reasons
(English + Hindi), filler words, pace, long pauses, eye contact % and smile %.

Stack:
- /backend: Python + FastAPI (main.py), run with uvicorn on 0.0.0.0:8000 so the phone
  can reach it over Wi-Fi. Speech-to-text: Whisper on Groq with word timestamps.
  Grammar: an LLM on Groq returning strict JSON. Key in backend/.env (GROQ_API_KEY),
  never committed.
- /app: Expo (React Native, TypeScript) with expo-router.
  Audio: expo-audio. Camera preview + face metrics: react-native-vision-camera with
  react-native-vision-camera-face-detector (ML Kit). These need an EAS development
  build, not Expo Go. Never record or upload video; send only audio and face numbers.
- The backend URL lives in one file, app/config.ts, so I can change my laptop IP easily.
- PROGRESS.md records what is done, what works, and what is next.

How to work with me:
- I am learning. Before writing code, explain the plan in 3-5 short bullets.
- Small files, short comments explaining each part.
- After each change, tell me exactly how to run and test it on Windows (PowerShell)
  and on my Android phone.
- Prefer the simplest thing that works; this code will be thrown away.
- Never print, log or commit my API key.