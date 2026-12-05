// Progress screen — last 30 days: score chart (one point per day = that day's
// average), quick stats, repeat mistakes, and every saved report (open / delete).
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { PROGRESS } from '../config';
import { deleteReport, loadHistory, type SavedReport } from '../lib/history';
import {
  dailyStats, dayIndex, fillerChange, lastNDays, prettyDay, repeatedMistakes, type DayStats,
} from '../lib/progress';
import LineChart from '../components/LineChart';

const COLORS = { words: '#1a237e', voice: '#43a047', presence: '#ff9800' };

export default function ProgressScreen() {
  const router = useRouter();
  const [entries, setEntries] = useState<SavedReport[] | null>(null); // null = loading

  // Reload every time the screen is shown (after recording or deleting).
  const reload = useCallback(() => {
    loadHistory().then(h => setEntries(lastNDays(h, PROGRESS.days)));
  }, []);
  useFocusEffect(reload);

  function confirmDelete(r: SavedReport) {
    Alert.alert('Delete this report?', r.question, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteReport(r.id).then(reload) },
    ]);
  }

  if (entries === null) return <View style={s.page} />;

  if (entries.length === 0) {
    return (
      <View style={[s.page, s.center]}>
        <Text style={s.emptyTitle}>No answers yet</Text>
        <Text style={s.muted}>Record an answer to start tracking your progress.</Text>
        <TouchableOpacity style={s.button} onPress={() => router.dismissTo('/home')}>
          <Text style={s.buttonText}>Pick a question</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const days = dailyStats(entries);
  const fillers = fillerChange(days);
  const mistakes = repeatedMistakes(entries, PROGRESS.topMistakes);

  // One chart slot per day in the window; days without answers stay empty.
  const slot = (pick: (d: DayStats) => number | null) => {
    const values: (number | null)[] = Array(PROGRESS.days).fill(null);
    for (const d of days) values[dayIndex(d.day, PROGRESS.days)] = pick(d);
    return values;
  };

  return (
    <ScrollView style={s.page} contentContainerStyle={s.content}>
      {/* ── Chart ── */}
      <View style={s.card}>
        <Text style={s.cardTitle}>Scores per day (last {PROGRESS.days} days)</Text>
        <LineChart
          slots={PROGRESS.days}
          xLabels={[`${PROGRESS.days} days ago`, 'Today']}
          series={[
            { label: 'Words', color: COLORS.words, values: slot(d => d.words) },
            { label: 'Voice', color: COLORS.voice, values: slot(d => d.voice) },
            { label: 'Presence', color: COLORS.presence, values: slot(d => d.presence) },
          ]}
        />
      </View>

      {/* ── Stat tiles ── */}
      <View style={s.tiles}>
        <View style={[s.card, s.tile]}>
          <Text style={s.big}>{entries.length}</Text>
          <Text style={s.muted}>answers recorded</Text>
        </View>
        <View style={[s.card, s.tile]}>
          <Text style={s.big}>{fillers === null ? '—' : fillers > 0 ? `+${fillers}` : fillers}</Text>
          <Text style={s.muted}>
            {fillers === null ? 'filler change (needs 2+ days)' : 'filler words per answer vs your first day'}
          </Text>
        </View>
      </View>

      {/* ── Mistakes you repeat ── */}
      <Text style={s.heading}>Mistakes you repeat</Text>
      {mistakes.length === 0 ? (
        <Text style={s.muted}>No repeat mistakes yet. Nice!</Text>
      ) : (
        mistakes.map(m => (
          <View key={m.category} style={[s.card, s.row]}>
            <View style={s.flex}>
              <Text style={s.rowTitle}>{m.category}</Text>
              <Text style={s.muted}>{m.count} times</Text>
            </View>
            {/* dismissTo = go back to the existing Home screen instead of stacking a new one */}
            <TouchableOpacity onPress={() => router.dismissTo('/home')}>
              <Text style={s.link}>Practise</Text>
            </TouchableOpacity>
          </View>
        ))
      )}

      {/* ── Saved reports, grouped by day ── */}
      <Text style={s.heading}>Your reports</Text>
      {days.map(d => (
        <View key={d.day} style={s.card}>
          <Text style={s.dayTitle}>
            {prettyDay(d.day)} · {d.reports.length} answer{d.reports.length > 1 ? 's' : ''}
          </Text>
          <Text style={s.muted}>Day average: {scoreLine(d.words, d.voice, d.presence)}</Text>

          {d.reports.map(r => (
            <View key={r.id} style={s.reportRow}>
              <TouchableOpacity
                style={s.flex}
                onPress={() => router.push({ pathname: '/report', params: { id: r.id } })}
              >
                <Text style={s.rowTitle} numberOfLines={1}>{r.question}</Text>
                <Text style={s.muted}>
                  {new Date(r.createdAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
                  {'  ·  '}
                  {scoreLine(r.report?.score_words?.value, r.report?.score_voice?.value, r.report?.score_presence?.value)}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => confirmDelete(r)} hitSlop={10}>
                <Text style={s.delete}>Delete</Text>
              </TouchableOpacity>
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

// "W 7.2 · V 6.0 · P —"
function scoreLine(w?: number | null, v?: number | null, p?: number | null) {
  const f = (n?: number | null) => (n == null ? '—' : n.toFixed(1));
  return `W ${f(w)} · V ${f(v)} · P ${f(p)}`;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f0f2ff' },
  content: { padding: 16, paddingBottom: 48 },
  center: { justifyContent: 'center', alignItems: 'center', padding: 24 },
  flex: { flex: 1 },

  card: { backgroundColor: '#fff', borderRadius: 12, padding: 14, marginBottom: 10, elevation: 1 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#333', marginBottom: 12 },

  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1 },
  big: { fontSize: 24, fontWeight: '800', color: '#1a237e' },

  heading: { fontSize: 16, fontWeight: '700', color: '#333', marginTop: 14, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rowTitle: { fontSize: 15, fontWeight: '600', color: '#222' },
  link: { fontSize: 15, fontWeight: '700', color: '#1a237e', textDecorationLine: 'underline' },

  dayTitle: { fontSize: 15, fontWeight: '700', color: '#1a237e' },
  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    marginTop: 10,
    paddingTop: 10,
  },
  delete: { color: '#c62828', fontSize: 14, marginLeft: 12 },

  muted: { fontSize: 13, color: '#777', marginTop: 2 },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#333', marginBottom: 6 },
  button: { marginTop: 18, backgroundColor: '#1a237e', borderRadius: 24, paddingHorizontal: 24, paddingVertical: 12 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
