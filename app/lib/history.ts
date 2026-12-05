// Saved reports, kept in one JSON file on the phone (never uploaded).
// Survives closing the app. Deleting the app deletes the file.
import * as FileSystem from 'expo-file-system/legacy';
import { HISTORY } from '../config';

export interface SavedReport {
  id: string;
  createdAt: string; // ISO date-time
  question: string;
  report: any;       // the backend's /analyze response, unchanged
}

const FILE = `${FileSystem.documentDirectory}history.json`;

// Newest first. A missing or broken file just means "no history yet".
export async function loadHistory(): Promise<SavedReport[]> {
  try {
    const info = await FileSystem.getInfoAsync(FILE);
    if (!info.exists) return [];
    const list = JSON.parse(await FileSystem.readAsStringAsync(FILE));
    return Array.isArray(list) ? list : [];
  } catch (e: any) {
    console.warn('Could not read history:', e.message);
    return [];
  }
}

async function saveHistory(list: SavedReport[]) {
  await FileSystem.writeAsStringAsync(FILE, JSON.stringify(list));
}

export async function addReport(question: string, report: any): Promise<string> {
  const entry: SavedReport = {
    id: String(Date.now()),
    createdAt: new Date().toISOString(),
    question,
    report,
  };
  const list = await loadHistory();
  await saveHistory([entry, ...list].slice(0, HISTORY.maxSaved));
  return entry.id;
}

export async function getReport(id: string): Promise<SavedReport | null> {
  return (await loadHistory()).find(r => r.id === id) ?? null;
}

export async function deleteReport(id: string) {
  const list = await loadHistory();
  await saveHistory(list.filter(r => r.id !== id));
}
