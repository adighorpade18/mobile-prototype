// Loads the camera + face tracker only inside a development/production build.
// In Expo Go the native code (NitroModules) is missing and importing would crash,
// so we fall back to stubs. Picked once at load time so hook order never changes.
import { useEffect } from 'react';
import Constants from 'expo-constants';
import type { CameraDevice } from 'react-native-vision-camera';
import * as stub from '../hooks/useFaceTrackerStub';

export const isNativeBuild = Constants.appOwnership !== 'expo';

type VisionCamera = typeof import('react-native-vision-camera');
type FaceTrackerModule = typeof import('../hooks/useFaceTracker');

function load<T>(loader: () => T): T | null {
  if (!isNativeBuild) return null;
  try {
    return loader();
  } catch {
    return null; // native module not built in — rebuild the APK
  }
}

export const VisionCamera = load<VisionCamera>(() => require('react-native-vision-camera'));

// <Camera> component, or null in Expo Go.
export const CameraView = VisionCamera?.Camera ?? null;

// Stand-ins used when VisionCamera is missing (same hook count either way).
const noDevice = (_position: 'front'): CameraDevice | undefined => undefined;
const noPermission = () => ({ hasPermission: false, requestPermission: async () => false });
const useCameraDevice = VisionCamera?.useCameraDevice ?? noDevice;
const useCameraPermission = VisionCamera?.useCameraPermission ?? noPermission;

// Front camera device, asking for camera permission on first use.
export function useFrontCamera() {
  const device = useCameraDevice('front');
  const { hasPermission, requestPermission } = useCameraPermission();

  // Ask once on mount; if denied, don't nag on every render.
  useEffect(() => {
    if (isNativeBuild && !hasPermission) requestPermission();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { device: hasPermission ? device : undefined, hasPermission, requestPermission };
}

export const useFaceTracker: FaceTrackerModule['useFaceTracker'] =
  load<FaceTrackerModule>(() => require('../hooks/useFaceTracker'))?.useFaceTracker ??
  stub.useFaceTracker;
