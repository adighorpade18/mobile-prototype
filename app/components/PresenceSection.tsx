import { StyleSheet, Text, View } from 'react-native';
import { PRESENCE_GOOD } from '../config';

interface Props {
  eyeContactPct: number | null;
  smilePct: number | null;
  headMovement: string | null;
}

export default function PresenceSection({ eyeContactPct, smilePct, headMovement }: Props) {
  if (eyeContactPct === null) {
    return (
      <Text style={s.empty}>
        Camera was not active during this session.
        Use the development build and allow camera access to measure presence.
      </Text>
    );
  }

  return (
    <View>
      <View style={s.row}>
        <Stat label="Eye contact" value={`${eyeContactPct}%`} good={eyeContactPct >= PRESENCE_GOOD.eyeContactPct} />
        <Stat label="Smiling"     value={`${smilePct ?? 0}%`} good={(smilePct ?? 0) >= PRESENCE_GOOD.smilePct} />
        <Stat label="Head"        value={headMovement ?? '—'}  good={headMovement === 'some'} />
      </View>

      <Text style={s.note}>
        Measured on your phone from what the camera sees; video is never saved.
      </Text>
    </View>
  );
}

function Stat({ label, value, good }: { label: string; value: string; good: boolean }) {
  return (
    <View style={s.stat}>
      <Text style={[s.statVal, good ? s.green : s.amber]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 14 },
  stat: { alignItems: 'center', flex: 1 },
  statVal: { fontSize: 22, fontWeight: '700', marginBottom: 2 },
  statLabel: { fontSize: 12, color: '#777' },
  green: { color: '#2e7d32' },
  amber: { color: '#e65100' },
  note: { fontSize: 12, color: '#999', textAlign: 'center', lineHeight: 18 },
  empty: { fontSize: 14, color: '#888', lineHeight: 20 },
});
