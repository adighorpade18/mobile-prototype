// All app settings in one place. Change values here; no other file needs editing.
import { RecordingPresets, type RecordingOptions } from 'expo-audio';

// ── Backend ──────────────────────────────────────────────────────────────────
// Deployed backend on Vercel (works on any phone, any network).
// Use the stable project domain, not the per-deployment "...-cdz4stiut-..." URL.
export const BACKEND_URL = 'https://mobile-prototype-lovat.vercel.app';
// Local testing instead: your laptop's Wi-Fi IP (PowerShell: ipconfig → IPv4 Address).
// export const BACKEND_URL = 'http://192.168.31.68:8000';

// ── Questions shown on the home screen ───────────────────────────────────────
export const QUESTIONS = [
  'Tell me about yourself.',
  'Why should we hire you?',
  'What are your strengths and weaknesses?',
  'Tell me about your final-year project.',
  'Where do you see yourself in 5 years?',
];

// ── Recording ────────────────────────────────────────────────────────────────
export const RECORDING = {
  maxSeconds: 120,
  // 16 kHz mono is what Whisper uses internally — smaller upload, same accuracy.
  audio: {
    ...RecordingPresets.HIGH_QUALITY,
    sampleRate: 16000,
    numberOfChannels: 1,
    bitRate: 128000,
  } as RecordingOptions,
};

// ── Face tracking ────────────────────────────────────────────────────────────
export const FACE = {
  // Process at most one detection result per this many ms (100 = ~10 per second).
  processEveryMs: 100,

  // "Looking at the camera" = both head angles inside these limits (degrees).
  // yaw = turn left/right, pitch = tilt up/down.
  eyeContactYawMax: 15,
  eyeContactPitchMax: 15,

  // ML Kit smilingProbability is 0–1; above this counts as a smile.
  smilingThreshold: 0.6,

  // Average head-angle change per detection (degrees) for each movement label.
  headMovementSome: 5,
  headMovementALot: 15,

  // Show "Look at the camera" after looking away for this long.
  lookAwayHintMs: 2000,

  // Size of the face guide square, as a fraction of screen width.
  guideSizeRatio: 0.7,
};

// ── Saved reports (stored on the phone only) ─────────────────────────────────
export const HISTORY = {
  maxSaved: 200, // oldest reports are dropped beyond this
};

// ── Progress screen ──────────────────────────────────────────────────────────
export const PROGRESS = {
  days: 30,        // chart + stats cover this many days
  topMistakes: 3,  // how many "Mistakes you repeat" to show
};

// ── Report: when a presence stat is shown green ──────────────────────────────
export const PRESENCE_GOOD = {
  eyeContactPct: 60,
  smilePct: 20,
};
