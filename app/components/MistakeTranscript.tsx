import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useState } from 'react';

export type Mistake = { said: string; better: string; why: string; why_hindi: string };
type Segment = { text: string; mistake?: Mistake };

function buildSegments(transcript: string, mistakes: Mistake[]): Segment[] {
  if (!mistakes.length) return [{ text: transcript }];

  // Find each mistake's position in the transcript (case-insensitive).
  const matches: { start: number; end: number; mistake: Mistake }[] = [];
  for (const m of mistakes) {
    const idx = transcript.toLowerCase().indexOf(m.said.toLowerCase());
    if (idx >= 0) matches.push({ start: idx, end: idx + m.said.length, mistake: m });
  }
  matches.sort((a, b) => a.start - b.start);

  // Drop overlapping matches, keeping the first.
  const clean: typeof matches = [];
  let lastEnd = 0;
  for (const match of matches) {
    if (match.start >= lastEnd) { clean.push(match); lastEnd = match.end; }
  }

  const segs: Segment[] = [];
  let pos = 0;
  for (const { start, end, mistake } of clean) {
    if (start > pos) segs.push({ text: transcript.slice(pos, start) });
    segs.push({ text: transcript.slice(start, end), mistake });
    pos = end;
  }
  if (pos < transcript.length) segs.push({ text: transcript.slice(pos) });
  return segs;
}

type Props = { transcript: string; mistakes: Mistake[] };

export default function MistakeTranscript({ transcript, mistakes }: Props) {
  const [active, setActive] = useState<Mistake | null>(null);
  const segments = buildSegments(transcript, mistakes);

  return (
    <>
      <Text style={s.transcript}>
        {segments.map((seg, i) =>
          seg.mistake ? (
            <Text key={i} style={s.highlight} onPress={() => setActive(seg.mistake!)}>
              {seg.text}
            </Text>
          ) : (
            <Text key={i}>{seg.text}</Text>
          )
        )}
      </Text>
      {mistakes.length === 0 && (
        <Text style={s.clean}>No grammar mistakes found!</Text>
      )}

      <Modal visible={!!active} transparent animationType="fade" onRequestClose={() => setActive(null)}>
        {/* Outer touch closes the modal */}
        <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={() => setActive(null)}>
          {/* Inner touch is absorbed so the modal stays open */}
          <TouchableOpacity style={s.modal} activeOpacity={1} onPress={() => {}}>
            <Row label="You said" value={`"${active?.said}"`} valueStyle={s.said} />
            <Row label="Better"   value={`"${active?.better}"`} valueStyle={s.better} />
            <Row label="Why"      value={active?.why ?? ''} />
            <Row label="Hindi"    value={active?.why_hindi ?? ''} />
            <TouchableOpacity style={s.closeBtn} onPress={() => setActive(null)}>
              <Text style={s.closeTxt}>Close</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

function Row({ label, value, valueStyle }: { label: string; value: string; valueStyle?: object }) {
  return (
    <View style={s.mRow}>
      <Text style={s.mLabel}>{label}</Text>
      <Text style={[s.mValue, valueStyle]}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  transcript: { fontSize: 15, color: '#333', lineHeight: 24 },
  highlight: {
    backgroundColor: '#fff9c4',
    color: '#b71c1c',
    fontWeight: '600',
    borderRadius: 3,
  },
  clean: { fontSize: 14, color: '#2e7d32', marginTop: 8 },

  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modal: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 20,
    width: '100%',
    elevation: 8,
  },
  mRow: { marginBottom: 12 },
  mLabel: { fontSize: 11, fontWeight: '700', color: '#888', textTransform: 'uppercase', marginBottom: 2 },
  mValue: { fontSize: 15, color: '#333', lineHeight: 22 },
  said:   { color: '#c62828', fontStyle: 'italic' },
  better: { color: '#2e7d32', fontStyle: 'italic' },

  closeBtn: {
    marginTop: 4,
    backgroundColor: '#1a237e',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  closeTxt: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
