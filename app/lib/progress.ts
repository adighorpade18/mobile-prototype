// Pure maths for the Progress screen — no UI, no storage.
import type { SavedReport } from './history';

export interface DayStats {
  day: string;              // local date, "YYYY-MM-DD"
  words: number | null;     // average score that day (null = no data)
  voice: number | null;
  presence: number | null;
  fillers: number;          // average filler words per answer that day
  reports: SavedReport[];   // that day's reports, newest first
}

// Local calendar day of a report, e.g. "2026-11-27".
export function dayKey(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Reports from the last `days` days (today counts as day 1).
export function lastNDays(history: SavedReport[], days: number): SavedReport[] {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return history.filter(r => new Date(r.createdAt) >= start);
}

// Average of the numbers, skipping missing ones (e.g. presence without camera).
function average(values: (number | null | undefined)[]): number | null {
  const nums = values.filter((v): v is number => typeof v === 'number');
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}

function fillerCount(r: SavedReport): number {
  return Object.values(r.report?.fillers ?? {}).reduce((a: number, b) => a + Number(b), 0);
}

// One entry per day that has answers, newest day first.
// Several answers on one day → their scores are averaged.
export function dailyStats(entries: SavedReport[]): DayStats[] {
  const byDay = new Map<string, SavedReport[]>();
  for (const r of entries) {
    const key = dayKey(r.createdAt);
    byDay.set(key, [...(byDay.get(key) ?? []), r]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([day, reports]) => ({
      day,
      words: average(reports.map(r => r.report?.score_words?.value)),
      voice: average(reports.map(r => r.report?.score_voice?.value)),
      presence: average(reports.map(r => r.report?.score_presence?.value)),
      fillers: average(reports.map(fillerCount)) ?? 0,
      reports,
    }));
}

// Fillers per answer: latest day minus first day. Negative = improving. Null if < 2 days.
export function fillerChange(days: DayStats[]): number | null {
  if (days.length < 2) return null;
  return Math.round(days[0].fillers - days[days.length - 1].fillers);
}

// Most common mistake categories, ignoring "Other".
export function repeatedMistakes(entries: SavedReport[], top: number) {
  const counts = new Map<string, number>();
  for (const r of entries) {
    for (const m of r.report?.mistakes ?? []) {
      const cat = m.category ?? 'Other';
      if (cat !== 'Other') counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([category, count]) => ({ category, count }))
    .filter(m => m.count >= 2) // "repeat" = at least twice
    .sort((a, b) => b.count - a.count)
    .slice(0, top);
}

// Position of a day inside the window: 0 = oldest day, days-1 = today.
export function dayIndex(day: string, days: number): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [y, m, d] = day.split('-').map(Number);
  const diff = Math.round((today.getTime() - new Date(y, m - 1, d).getTime()) / 86400000);
  return days - 1 - diff;
}

// "27 Nov" style label.
export function prettyDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}
