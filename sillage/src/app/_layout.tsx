import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getDb } from '../lib/db';
import { useStore } from '../lib/store';
import { ScreenEnter } from '../components/motion';
import { colors } from '../lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Jost_300Light: require('@expo-google-fonts/jost/300Light/Jost_300Light.ttf'),
    Jost_400Regular: require('@expo-google-fonts/jost/400Regular/Jost_400Regular.ttf'),
    Jost_500Medium: require('@expo-google-fonts/jost/500Medium/Jost_500Medium.ttf'),
  });
  const hydrated = useStore((s) => s.hydrated);
  const ready = fontsLoaded && hydrated;

  useEffect(() => {
    // Charge la base pendant l'ecran de demarrage
    getDb();
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: 'slide_from_right',
        }}
        screenLayout={({ children, route }) =>
          route.name === '(tabs)' || route.name === 'onboarding' ? children : <ScreenEnter>{children}</ScreenEnter>
        }
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="parfum/[id]" />
        <Stack.Screen name="marque/[id]" />
        <Stack.Screen name="preferences" />
        <Stack.Screen name="notes" options={{ presentation: 'modal' }} />
        <Stack.Screen name="ajouter" options={{ presentation: 'modal' }} />
        <Stack.Screen name="dupes" />
        <Stack.Screen name="comparer" />
        <Stack.Screen name="layering" />
        <Stack.Screen name="sommelier" />
        <Stack.Screen name="dressing" />
      </Stack>
    </SafeAreaProvider>
  );
}
