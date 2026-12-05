// Square in the middle of the camera preview showing where to put your face.
// Colour shows the live status: white = no face, amber = looking away, green = good.
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { FACE } from '../config';
import type { FaceStatus } from '../hooks/useFaceTracker';

const LOOK: Record<FaceStatus, { color: string; label: string }> = {
  'no-face':      { color: 'rgba(255,255,255,0.8)', label: 'Place your face in the square' },
  'looking-away': { color: '#ffb300',               label: 'Look at the camera' },
  'looking':      { color: '#43a047',               label: 'Good — keep looking here' },
};

export default function FaceGuide({ status }: { status: FaceStatus }) {
  const { width } = useWindowDimensions();
  const size = width * FACE.guideSizeRatio;
  const { color, label } = LOOK[status];

  return (
    <View style={s.wrap} pointerEvents="none">
      <View style={[s.square, { width: size, height: size, borderColor: color }]} />
      <Text style={[s.label, { color }]}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  square: { borderWidth: 3, borderRadius: 24 },
  label: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: '600',
    textShadowColor: 'rgba(0,0,0,0.8)',
    textShadowRadius: 4,
  },
});
