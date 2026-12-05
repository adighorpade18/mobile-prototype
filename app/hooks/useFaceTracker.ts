/**
 * useFaceTracker — live face status for the guide square + stats while recording.
 *
 * WHAT ML KIT GIVES US (per detected face)
 *   yawAngle   — head turned left/right in degrees (0 = straight at the phone).
 *   pitchAngle — head tilted up/down in degrees (some Android phones always report 0).
 *   smilingProbability — 0..1 guess that the person is smiling.
 *
 * LIMITS
 *   - Glasses and low light make angles less accurate (off by 5–10°).
 *   - Angles are relative to the phone, so a tilted phone shifts the baseline.
 *   - An open mouth can look like a smile; a subtle smile may be missed.
 *   - Only the first face is used.
 *
 * WHY IT IS SMOOTH
 *   - The native detector output is created ONCE (useMemo with no deps). Re-creating
 *     it makes the camera session reconfigure, which freezes the preview.
 *   - Results are throttled to FACE.processEveryMs.
 *   - React state only changes when the status/hint actually changes, so the
 *     screen re-renders a few times per second at most, not every frame.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createFaceDetectorOutput, type Face } from 'react-native-vision-camera-face-detector';
import type { CameraOutput } from 'react-native-vision-camera';
import { FACE } from '../config';

export type HeadMovement = 'steady' | 'some' | 'a lot';
export type FaceStatus = 'no-face' | 'looking-away' | 'looking';

export interface FacePayload {
  eye_contact_pct: number;
  smile_pct: number;
  head_movement: HeadMovement;
}

export interface FaceTracker {
  faceDetectorOutput: CameraOutput | null;
  status: FaceStatus;
  hint: string | null;
  reset: () => void;
  getFacePayload: () => FacePayload | null;
}

// Running totals for one recording.
const emptyStats = () => ({
  total: 0,
  eyeContact: 0,
  smiling: 0,
  angleChangeSum: 0,
  angleChangeCount: 0,
  prevYaw: null as number | null,
  prevPitch: null as number | null,
});

function isLookingAtCamera(face: Face): boolean {
  return (
    Math.abs(face.yawAngle ?? 0) <= FACE.eyeContactYawMax &&
    Math.abs(face.pitchAngle ?? 0) <= FACE.eyeContactPitchMax
  );
}

export function useFaceTracker(isRecording: boolean): FaceTracker {
  const [status, setStatus] = useState<FaceStatus>('no-face');
  const [hint, setHint] = useState<string | null>(null);

  // Refs hold per-frame data without causing re-renders.
  const stats = useRef(emptyStats());
  const recordingRef = useRef(isRecording);
  const lastProcessedAt = useRef(0);
  const lookAwaySince = useRef<number | null>(null);

  useEffect(() => { recordingRef.current = isRecording; }, [isRecording]);

  // React skips the re-render when the new value equals the old one.
  const onFaces = useRef((faces: Face[]) => {
    const now = Date.now();
    if (now - lastProcessedAt.current < FACE.processEveryMs) return;
    lastProcessedAt.current = now;

    const face = faces[0];
    const looking = face ? isLookingAtCamera(face) : false;
    const next: FaceStatus = !face ? 'no-face' : looking ? 'looking' : 'looking-away';
    setStatus(next);

    lookAwaySince.current = looking ? null : lookAwaySince.current ?? now;

    if (!recordingRef.current) {
      setHint(null);
      return;
    }

    recordFrame(stats.current, face, looking);
    setHint(
      next === 'no-face' ? 'Move into the frame' :
      next === 'looking-away' && now - (lookAwaySince.current ?? now) >= FACE.lookAwayHintMs
        ? 'Look at the camera'
        : null,
    );
  }).current;

  // Created once — see "WHY IT IS SMOOTH" above.
  const faceDetectorOutput = useMemo(
    () =>
      createFaceDetectorOutput({
        performanceMode: 'fast',
        runClassifications: true, // needed for smilingProbability
        runLandmarks: false,
        runContours: false,
        outputResolution: 'preview', // small buffers = faster detection
        onFacesDetected: onFaces,
        onError: (e) => console.warn('Face detector error:', e.message),
      }),
    [onFaces],
  );

  const reset = useCallback(() => {
    stats.current = emptyStats();
    lookAwaySince.current = null;
    setHint(null);
  }, []);

  const getFacePayload = useCallback(() => summarize(stats.current), []);

  return { faceDetectorOutput, status, hint, reset, getFacePayload };
}

// ── Pure helpers ─────────────────────────────────────────────────────────────

function recordFrame(s: ReturnType<typeof emptyStats>, face: Face | undefined, looking: boolean) {
  s.total += 1;
  if (!face) {
    s.prevYaw = s.prevPitch = null; // face lost — don't count the jump when it returns
    return;
  }
  if (looking) s.eyeContact += 1;
  if ((face.smilingProbability ?? 0) >= FACE.smilingThreshold) s.smiling += 1;

  const yaw = face.yawAngle ?? 0;
  const pitch = face.pitchAngle ?? 0;
  if (s.prevYaw !== null && s.prevPitch !== null) {
    s.angleChangeSum += (Math.abs(yaw - s.prevYaw) + Math.abs(pitch - s.prevPitch)) / 2;
    s.angleChangeCount += 1;
  }
  s.prevYaw = yaw;
  s.prevPitch = pitch;
}

function summarize(s: ReturnType<typeof emptyStats>): FacePayload | null {
  if (s.total === 0) return null;
  const avgChange = s.angleChangeCount ? s.angleChangeSum / s.angleChangeCount : 0;
  return {
    eye_contact_pct: Math.round((s.eyeContact / s.total) * 100),
    smile_pct: Math.round((s.smiling / s.total) * 100),
    head_movement:
      avgChange >= FACE.headMovementALot ? 'a lot' :
      avgChange >= FACE.headMovementSome ? 'some' : 'steady',
  };
}
