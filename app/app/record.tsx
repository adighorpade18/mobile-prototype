// Record screen — camera preview with face guide on top, controls below.
// Records audio only; the camera just measures face numbers on the phone.
import { useEffect, useRef, useState } from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AudioModule, useAudioRecorder } from 'expo-audio';
import { RECORDING } from '../config';
import { analyzeAnswer, ApiError } from '../lib/api';
import { CameraView, isNativeBuild, useFaceTracker, useFrontCamera } from '../lib/nativeCamera';
import { addReport } from '../lib/history';
import { loadName } from '../store';
import type { FacePayload } from '../hooks/useFaceTracker';
import FaceGuide from '../components/FaceGuide';
import ErrorBox from '../components/ErrorBox';

type Phase = 'idle' | 'recording' | 'uploading';

// What went wrong, and what "Try again" should do about it.
interface ScreenError {
  title: string;
  message: string;
  retry: 'resend' | 'record' | 'mic';
}

export default function RecordScreen() {
  const { question = '' } = useLocalSearchParams<{ question: string }>();
  const router = useRouter();

  const [phase, setPhase] = useState<Phase>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<ScreenError | null>(null);

  // Last finished recording, kept so "Try again" can re-send it without re-recording.
  const lastTake = useRef<{ uri: string; face: FacePayload | null } | null>(null);

  const recorder = useAudioRecorder(RECORDING.audio);
  const camera = useFrontCamera();
  const face = useFaceTracker(phase === 'recording');

  // 1-second timer while recording
  useEffect(() => {
    if (phase !== 'recording') return;
    const id = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(id);
  }, [phase]);

  // Auto-stop at the time limit
  useEffect(() => {
    if (elapsed >= RECORDING.maxSeconds && phase === 'recording') handleStop();
  }, [elapsed, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleStart() {
    setError(null);
    const perm = await AudioModule.requestRecordingPermissionsAsync();
    if (!perm.granted) {
      // If Android won't show the popup again, the only way is the Settings app.
      if (!perm.canAskAgain) Linking.openSettings();
      setError({
        title: 'Microphone needed',
        message: 'SpeakCoach needs the microphone to hear your answer. Please allow it, then try again.',
        retry: 'mic',
      });
      return;
    }
    try {
      setElapsed(0);
      face.reset();
      await recorder.prepareToRecordAsync();
      recorder.record();
      setPhase('recording');
    } catch (e: any) {
      console.warn('Recorder failed to start:', e.message);
      setError({
        title: "Couldn't start recording",
        message: 'Close any other app using the microphone, then try again.',
        retry: 'record',
      });
    }
  }

  async function handleStop() {
    if (phase !== 'recording') return;
    const facePayload = face.getFacePayload(); // snapshot before anything resets
    setPhase('uploading');
    try {
      await recorder.stop();
    } catch (e: any) {
      console.warn('Recorder failed to stop:', e.message);
    }

    if (!recorder.uri) {
      setPhase('idle');
      setError({ title: 'Nothing was recorded', message: 'Please record your answer again.', retry: 'record' });
      return;
    }
    lastTake.current = { uri: recorder.uri, face: facePayload };
    await upload();
  }

  // Sends lastTake to the backend and opens the report, or shows a friendly error.
  async function upload() {
    const take = lastTake.current;
    if (!take) return;
    setError(null);
    setPhase('uploading');
    try {
      const report = await analyzeAnswer({ audioUri: take.uri, question, name: loadName(), face: take.face });
      const id = await addReport(question, report); // saved on the phone for Progress
      router.replace({ pathname: '/report', params: { id } });
    } catch (e: any) {
      const canResend = e instanceof ApiError ? e.canResend : true;
      setPhase('idle');
      setError({
        title: canResend ? "Couldn't analyse your answer" : "We couldn't hear you clearly",
        message: e instanceof ApiError ? e.message : 'Something unexpected happened. Please try again.',
        retry: canResend ? 'resend' : 'record',
      });
    }
  }

  function onTryAgain() {
    if (error?.retry === 'resend') upload();
    else if (error?.retry === 'mic') handleStart();
    else { setError(null); setElapsed(0); } // 'record': back to the Start button
  }

  // Camera permission: ask again, or open Settings if Android has stopped asking.
  async function retryCamera() {
    const granted = await camera.requestPermission();
    if (!granted) Linking.openSettings();
  }

  const time = `${String(Math.floor(elapsed / 60)).padStart(2, '0')}:${String(elapsed % 60).padStart(2, '0')}`;
  const limit = `${Math.floor(RECORDING.maxSeconds / 60)}:${String(RECORDING.maxSeconds % 60).padStart(2, '0')}`;

  return (
    <View style={s.screen}>
      {/* ── Camera area ── */}
      <View style={s.cameraArea}>
        {CameraView && camera.device && face.faceDetectorOutput ? (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              device={camera.device}
              isActive={phase !== 'uploading'}
              outputs={[face.faceDetectorOutput]}
            />
            <FaceGuide status={face.status} />
          </>
        ) : isNativeBuild && !camera.hasPermission ? (
          <View style={s.cameraError}>
            <ErrorBox
              title="Camera is off"
              message="Allow camera access to measure eye contact and smiling. You can still record without it — only your voice will be scored."
              onRetry={retryCamera}
            />
          </View>
        ) : (
          <Text style={s.noCamera}>
            Camera preview isn't available here. You can still record your answer.
          </Text>
        )}

        {face.hint ? (
          <View style={s.hint} pointerEvents="none">
            <Text style={s.hintText}>{face.hint}</Text>
          </View>
        ) : null}
      </View>

      {/* ── Controls ── */}
      <View style={s.panel}>
        <Text style={s.question} numberOfLines={2}>{question}</Text>
        <Text style={s.timer}>{time}<Text style={s.limit}>  / {limit}</Text></Text>

        {phase === 'uploading' ? (
          <Text style={s.busy}>Analysing your answer… (about 10 seconds)</Text>
        ) : error ? (
          <ErrorBox
            title={error.title}
            message={error.message}
            onRetry={onTryAgain}
            secondLabel={error.retry === 'resend' ? 'Record a new answer instead' : undefined}
            onSecond={() => { setError(null); setElapsed(0); }}
          />
        ) : (
          <TouchableOpacity
            style={[s.button, phase === 'recording' ? s.stop : s.start]}
            onPress={phase === 'recording' ? handleStop : handleStart}
          >
            <Text style={s.buttonText}>{phase === 'recording' ? 'Stop' : 'Start'}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },

  cameraArea: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  noCamera: { color: '#aaa', fontSize: 14, padding: 24, textAlign: 'center' },
  cameraError: { alignSelf: 'stretch', padding: 20 },

  hint: {
    position: 'absolute',
    top: 16,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
  },
  hintText: { color: '#fff', fontSize: 15, fontWeight: '600' },

  panel: {
    backgroundColor: '#f0f2ff',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    alignItems: 'center',
  },
  question: { fontSize: 15, fontWeight: '600', color: '#1a237e', textAlign: 'center', marginBottom: 8 },
  timer: { fontSize: 40, fontWeight: '200', color: '#333', marginBottom: 12 },
  limit: { fontSize: 14, color: '#999' },

  button: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', elevation: 4 },
  start: { backgroundColor: '#43a047' },
  stop: { backgroundColor: '#e53935' },
  buttonText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },

  busy: { fontSize: 16, color: '#555', paddingVertical: 36, textAlign: 'center' },
});
