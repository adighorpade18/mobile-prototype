/**
 * Report screen — shows one saved report. Opened with ?id=... from the Record
 * screen (just recorded) or the Progress screen (older report).
 */
import { useEffect, useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { deleteReport, getReport, type SavedReport } from '../lib/history';
import ScoreCard from '../components/ScoreCard';
import MistakeTranscript from '../components/MistakeTranscript';
import VoiceSection from '../components/VoiceSection';
import PresenceSection from '../components/PresenceSection';
import BetterAnswer from '../components/BetterAnswer';
import ErrorBox from '../components/ErrorBox';

export default function ReportScreen() {
  const router = useRouter();
  const { id = '' } = useLocalSearchParams<{ id: string }>();

  // undefined = still loading, null = not found
  const [saved, setSaved] = useState<SavedReport | null | undefined>(undefined);
  useEffect(() => { getReport(id).then(setSaved); }, [id]);
  const data = saved?.report;
  const question = saved?.question ?? '';

  // Store each section's Y offset so score cards can scroll to them.
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [sectionY, setSectionY] = useState<Record<string, number>>({});
  const captureY = (key: string) => (e: any) =>
    setSectionY(prev => ({ ...prev, [key]: e.nativeEvent.layout.y }));
  const scrollTo = (key: string) =>
    scrollRef.current?.scrollTo({ y: sectionY[key] ?? 0, animated: true });

  function confirmDelete() {
    Alert.alert('Delete this report?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteReport(id);
          if (router.canGoBack()) router.back();
          else router.replace('/home');
        },
      },
    ]);
  }

  if (saved === undefined) return <View style={s.scroll} />;

  if (!data) {
    return (
      <View style={s.emptyPage}>
        <ErrorBox
          title="No report yet"
          message="We couldn't find a report. Pick a question and record your answer."
          onRetry={() => router.replace('/home')}
          retryLabel="Go to questions"
        />
      </View>
    );
  }

  return (
    <ScrollView ref={scrollRef} style={s.scroll} contentContainerStyle={s.page}>
      {/* Date of this report in the header */}
      <Stack.Screen
        options={{ title: new Date(saved!.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) }}
      />
      <Text style={s.question}>{question}</Text>

      {/* ── Score cards ─────────────────────────────────────────────────── */}
      <View style={s.cards}>
        <ScoreCard
          label="Words"
          score={data.score_words?.value}
          how={data.score_words?.how}
          onPress={() => scrollTo('words')}
        />
        <ScoreCard
          label="Voice"
          score={data.score_voice?.value}
          how={data.score_voice?.how}
          onPress={() => scrollTo('voice')}
        />
        <ScoreCard
          label="Presence"
          score={data.score_presence?.value}
          how={data.score_presence?.how}
          onPress={() => scrollTo('presence')}
        />
      </View>

      {/* ── Fix these 3 first ────────────────────────────────────────────── */}
      {(data.top_fixes ?? []).length > 0 && (
        <Section title="Fix these 3 first">
          {(data.top_fixes as string[]).map((f, i) => (
            <Text key={i} style={s.fix}>{i + 1}. {f}</Text>
          ))}
        </Section>
      )}

      {/* ── Words ───────────────────────────────────────────────────────── */}
      <Section title="Words" onLayout={captureY('words')}>
        <MistakeTranscript
          transcript={data.transcript ?? ''}
          mistakes={data.mistakes ?? []}
        />
      </Section>

      {/* ── Voice ───────────────────────────────────────────────────────── */}
      <Section title="Voice" onLayout={captureY('voice')}>
        <VoiceSection
          wpm={data.words_per_minute ?? 0}
          fillers={data.fillers ?? {}}
          pauses={data.pauses ?? []}
        />
      </Section>

      {/* ── Presence ────────────────────────────────────────────────────── */}
      <Section title="Presence" onLayout={captureY('presence')}>
        <PresenceSection
          eyeContactPct={data.eye_contact_pct ?? null}
          smilePct={data.smile_pct ?? null}
          headMovement={data.head_movement ?? null}
        />
      </Section>

      {/* ── Better answer ───────────────────────────────────────────────── */}
      <Section title="Better answer" onLayout={captureY('better')}>
        <BetterAnswer
          text={data.better_answer ?? ''}
          onRecordAgain={() =>
            router.push({ pathname: '/record', params: { question } })
          }
          onHome={() => router.replace('/home')}
        />
      </Section>

      <TouchableOpacity style={s.deleteButton} onPress={confirmDelete}>
        <Text style={s.deleteText}>Delete this report</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function Section({
  title,
  children,
  onLayout,
}: {
  title: string;
  children: React.ReactNode;
  onLayout?: (e: any) => void;
}) {
  return (
    <View style={s.section} onLayout={onLayout}>
      <Text style={s.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: '#f0f2ff' },
  page: { padding: 12, paddingBottom: 48 },
  emptyPage: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f0f2ff' },

  cards: { flexDirection: 'row', marginBottom: 12 },

  section: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1a237e',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  fix: { fontSize: 14, color: '#333', marginBottom: 8, lineHeight: 20 },
  question: { fontSize: 15, fontWeight: '600', color: '#1a237e', marginBottom: 10, paddingHorizontal: 4 },
  deleteButton: { alignSelf: 'center', padding: 12, marginTop: 4 },
  deleteText: { color: '#c62828', fontSize: 14, fontWeight: '600' },
});
