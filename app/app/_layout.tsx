import { useFonts } from 'expo-font';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';
import ErrorBox from '../components/ErrorBox';

SplashScreen.preventAutoHideAsync();

// Shown instead of a red crash screen if any screen throws while rendering.
// expo-router picks up this export automatically; retry re-renders the screen.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  console.warn('Screen crashed:', error.message);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f0f2ff' }}>
      <ErrorBox message="This screen hit a problem. Tap below to reload it." onRetry={retry} />
    </View>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  useEffect(() => { if (error) throw error; }, [error]);
  useEffect(() => { if (loaded) SplashScreen.hideAsync(); }, [loaded]);

  if (!loaded) return null;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: '#1a237e' },
        headerTintColor: '#fff',
        headerTitleStyle: { fontWeight: '700' },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="home" options={{ title: 'SpeakCoach' }} />
      <Stack.Screen name="record" options={{ title: 'Record Answer' }} />
      <Stack.Screen name="report" options={{ title: 'Your Report' }} />
      <Stack.Screen name="progress" options={{ title: 'Your progress' }} />
    </Stack>
  );
}
