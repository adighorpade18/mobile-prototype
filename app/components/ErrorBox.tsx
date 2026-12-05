// Friendly error card with a "Try again" button. Every error in the app uses this.
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  title?: string;
  message: string;
  onRetry: () => void;
  retryLabel?: string;
  // Optional second, quieter action (e.g. "Record again").
  secondLabel?: string;
  onSecond?: () => void;
}

export default function ErrorBox({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  secondLabel,
  onSecond,
}: Props) {
  return (
    <View style={s.box}>
      <Text style={s.title}>{title}</Text>
      <Text style={s.message}>{message}</Text>

      <TouchableOpacity style={s.button} onPress={onRetry}>
        <Text style={s.buttonText}>{retryLabel}</Text>
      </TouchableOpacity>

      {secondLabel && onSecond ? (
        <TouchableOpacity onPress={onSecond}>
          <Text style={s.second}>{secondLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  box: {
    alignSelf: 'stretch',
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderLeftWidth: 4,
    borderLeftColor: '#e65100',
    elevation: 2,
  },
  title: { fontSize: 16, fontWeight: '700', color: '#333', marginBottom: 6 },
  message: { fontSize: 14, color: '#555', textAlign: 'center', lineHeight: 20, marginBottom: 14 },
  button: { backgroundColor: '#1a237e', borderRadius: 24, paddingHorizontal: 28, paddingVertical: 10 },
  buttonText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  second: { marginTop: 12, color: '#1a237e', fontSize: 14 },
});
