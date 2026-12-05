// Welcome screen — the first thing a new user sees. Start → home (question list).
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <View style={s.page}>
      <Text style={s.title}>SpeakCoach</Text>

      <Text style={s.line}>🎤  Answer an interview question out loud, for up to 2 minutes.</Text>
      <Text style={s.line}>📝  Get a report on grammar, filler words, pace, eye contact and smiling.</Text>
      <Text style={s.line}>🔒  Video is never saved or sent. Only your voice and a few face numbers.</Text>

      {/* replace, not push: Back from home should exit, not return here. */}
      <TouchableOpacity style={s.button} onPress={() => router.replace('/home')}>
        <Text style={s.buttonText}>Start</Text>
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#1a237e', padding: 28, justifyContent: 'center' },
  title: { fontSize: 34, fontWeight: '800', color: '#fff', marginBottom: 32 },
  line: { fontSize: 17, color: '#e8eaf6', lineHeight: 26, marginBottom: 18 },
  button: {
    marginTop: 28,
    backgroundColor: '#43a047',
    borderRadius: 30,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontSize: 19, fontWeight: '700' },
});
