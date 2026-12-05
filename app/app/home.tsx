// Home screen (after Welcome) — optional name + list of practice questions.
import { useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { QUESTIONS } from '../config';
import { loadName, saveName } from '../store';

export default function HomeScreen() {
  const router = useRouter();
  const [name, setName] = useState(loadName());

  function onNameChange(text: string) {
    setName(text);
    saveName(text);
  }

  return (
    <View style={s.page}>
      <TouchableOpacity style={s.progress} onPress={() => router.push('/progress')}>
        <Text style={s.progressText}>📈  Your progress & saved reports</Text>
        <Text style={s.arrowLight}>›</Text>
      </TouchableOpacity>

      {/* Telling the backend your name helps it spell Marathi/Indian names correctly. */}
      <Text style={s.label}>Your name (optional — helps spell it correctly)</Text>
      <TextInput
        style={s.input}
        value={name}
        onChangeText={onNameChange}
        placeholder="e.g. Aditya Ghorpade"
        autoCapitalize="words"
        autoCorrect={false}
      />

      <Text style={s.label}>Tap a question to practise your answer.</Text>
      <FlatList
        data={QUESTIONS}
        keyExtractor={item => item}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={s.card}
            onPress={() => router.push({ pathname: '/record', params: { question: item } })}
          >
            <Text style={s.cardText}>{item}</Text>
            <Text style={s.arrow}>›</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#f0f2ff', padding: 16 },
  label: { fontSize: 14, color: '#666', marginBottom: 8 },
  input: {
    backgroundColor: '#fff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#dde',
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 16,
    marginBottom: 10,
    elevation: 2,
  },
  cardText: { flex: 1, fontSize: 15, color: '#1a237e' },
  arrow: { fontSize: 20, color: '#aaa' },
  progress: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a237e',
    borderRadius: 10,
    padding: 16,
    marginBottom: 20,
  },
  progressText: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '700' },
  arrowLight: { fontSize: 20, color: '#c5cae9' },
});
