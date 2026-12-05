// Talks to the backend. Returns the report JSON or throws an ApiError with a
// friendly message. Technical details go to the dev console only.
import * as FileSystem from 'expo-file-system/legacy';
import { FileSystemUploadType } from 'expo-file-system/legacy';
import { BACKEND_URL } from '../config';
import type { FacePayload } from '../hooks/useFaceTracker';

// canResend = true  → sending the same recording again might work (network/server hiccup).
// canResend = false → the recording itself was the problem (e.g. silence); record again.
export class ApiError extends Error {
  constructor(message: string, public canResend: boolean) {
    super(message);
  }
}

interface AnalyzeInput {
  audioUri: string;
  question: string;
  name: string;
  face: FacePayload | null;
}

export async function analyzeAnswer({ audioUri, question, name, face }: AnalyzeInput) {
  const url = `${BACKEND_URL}/analyze`;
  const parameters: Record<string, string> = { question, name };
  if (face) parameters.face = JSON.stringify(face);

  let res;
  try {
    res = await FileSystem.uploadAsync(url, audioUri, {
      httpMethod: 'POST',
      uploadType: FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType: 'audio/m4a',
      parameters,
    });
  } catch (e: any) {
    console.warn(`Upload to ${url} failed:`, e.message);
    throw new ApiError(
      "Couldn't reach the SpeakCoach server. Check you're on the same Wi-Fi as the laptop running it.",
      true,
    );
  }

  // 422 = backend couldn't hear enough speech; its message is already friendly.
  if (res.status === 422) {
    throw new ApiError(readDetail(res.body) ?? "We couldn't hear your answer clearly.", false);
  }
  if (res.status < 200 || res.status >= 300) {
    console.warn(`Backend error ${res.status}:`, res.body);
    throw new ApiError('The server had a problem analysing your answer. Please try again.', true);
  }

  try {
    return JSON.parse(res.body);
  } catch {
    throw new ApiError('The server sent back something unexpected. Please try again.', true);
  }
}

// FastAPI puts the reason in { detail: "..." }.
function readDetail(body: string): string | null {
  try {
    const detail = JSON.parse(body)?.detail;
    return typeof detail === 'string' ? detail : null;
  } catch {
    return null;
  }
}
