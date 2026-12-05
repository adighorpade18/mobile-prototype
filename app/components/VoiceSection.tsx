import { StyleSheet, Text, View } from 'react-native';

type Pause = { start: number; duration: number };
type Props = { wpm: number; fillers: Record<string, number>; pauses: Pause[] };

function fmt(secs: number): string {
  const m = Math.floor(secs / 60);
  const s = String(Math.floor(secs % 60)).padStart(2, '0');
  return `${m}:${s}`;
}

export default function VoiceSection({ wpm, fillers, pauses }: Props) {
  const pace = wpm < 100 ? 'too slow' : wpm > 160 ? 'too fast' : 'good pace';
  const paceColor = pace === 'good pace' ? '#2e7d32' : '#e65100';
  const fillerEntries = Object.entries(fillers).filter(([, v]) => v > 0);
  const longPauses = pauses.filter(p => p.duration >= 2);

  return (
    <View>
      {/* Pace */}
      <View style={s.wpmRow}>
        <Text style={s.wpmNum}>{Math.round(wpm)}</Text>
        <View>
          <Text style={s.wpmLabel}>words / minute</Text>
          <Text style={[s.wpmPace, { color: paceColor }]}>{pace}</Text>
        </View>
      </View>
      <Text style={s.ideal}>Ideal range: 120 – 160 wpm</Text>

      {/* Fillers */}
      {fillerEntries.length > 0 ? (
        <View style={s.block}>
          <Text style={s.subTitle}>Filler words</Text>
          <View style={s.chips}>
            {fillerEntries.map(([word, count]) => (
              <View key={word} style={s.chip}>
                <Text style={s.chipTxt}>"{word}" × {count}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : (
        <Text style={s.clean}>No filler words detected!</Text>
      )}

      {/* Long pauses */}
      {longPauses.length > 0 && (
        <View style={s.block}>
          <Text style={s.subTitle}>Long pauses (≥ 2 s)</Text>
          {longPauses.map((p, i) => (
            <Text key={i} style={s.pause}>
              At {fmt(p.start)} — {p.duration.toFixed(1)} s
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wpmRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
  wpmNum: { fontSize: 48, fontWeight: '200', color: '#333', marginRight: 12 },
  wpmLabel: { fontSize: 14, color: '#555' },
  wpmPace: { fontSize: 13, fontWeight: '600' },
  ideal: { fontSize: 11, color: '#999', marginBottom: 16 },

  block: { marginTop: 12 },
  subTitle: { fontSize: 13, fontWeight: '700', color: '#555', marginBottom: 8, textTransform: 'uppercase' },

  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: '#fff3e0',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipTxt: { fontSize: 13, color: '#e65100', fontWeight: '600' },

  pause: { fontSize: 14, color: '#333', marginBottom: 4 },
  clean: { fontSize: 14, color: '#2e7d32', marginTop: 4 },
});
