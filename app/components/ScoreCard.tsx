import { StyleSheet, Text, TouchableOpacity } from 'react-native';

type Props = {
  label: string;
  score: number | null;
  how: string | null;
  onPress: () => void;
};

export default function ScoreCard({ label, score, how, onPress }: Props) {
  const hasScore = score != null;
  const scoreColor = hasScore
    ? score >= 7 ? '#2e7d32' : score >= 4 ? '#e65100' : '#c62828'
    : '#888';

  return (
    <TouchableOpacity style={s.card} onPress={onPress} activeOpacity={0.75}>
      <Text style={[s.score, { color: scoreColor }]}>
        {hasScore ? score.toFixed(1) : '—'}
      </Text>
      <Text style={s.label}>{label}</Text>
      <Text style={s.sub} numberOfLines={2}>
        {hasScore ? (how ?? '') : 'Coming soon'}
      </Text>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    marginHorizontal: 4,
    alignItems: 'center',
    minHeight: 110,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
  },
  score: { fontSize: 34, fontWeight: '700', lineHeight: 40 },
  label: { fontSize: 13, fontWeight: '600', color: '#333', marginTop: 2 },
  sub: { fontSize: 10, color: '#888', textAlign: 'center', marginTop: 4, lineHeight: 14 },
});
