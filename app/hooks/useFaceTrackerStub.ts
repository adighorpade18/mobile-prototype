// No-op face tracker for Expo Go (no native camera code there).
// Same shape as the real useFaceTracker so record.tsx can use either.
import type { FaceTracker } from './useFaceTracker';

export function useFaceTracker(_isRecording: boolean): FaceTracker {
  return {
    faceDetectorOutput: null,
    status: 'no-face',
    hint: null,
    reset: () => {},
    getFacePayload: () => null,
  };
}
