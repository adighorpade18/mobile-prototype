import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type Props = { text: string; onRecordAgain: () => void; onHome: () => void };

export default function BetterAnswer({ text, onRecordAgain, onHome }: Props) {
  return (
    <View>
      <Text style={s.text}>{text}</Text>
      <View style={s.buttons}>
        <TouchableOpacity style={[s.btn, s.primary]} onPress={onRecordAgain}>
          <Text style={s.primaryTxt}>Record again</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[s.btn, s.secondary]} onPress={onHome}>
          <Text style={s.secondaryTxt}>Home</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  text: { fontSize: 15, color: '#333', lineHeight: 24, marginBottom: 20 },
  buttons: { flexDirection: 'row', gap: 12 },
  btn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  primary: { backgroundColor: '#1a237e' },
  secondary: { backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#1a237e' },
  primaryTxt: { color: '#fff', fontWeight: '700', fontSize: 15 },
  secondaryTxt: { color: '#1a237e', fontWeight: '700', fontSize: 15 },
});
