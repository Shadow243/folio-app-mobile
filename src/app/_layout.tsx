import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import * as SplashScreen from 'expo-splash-screen';
import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Image, StyleSheet, Text, useColorScheme, View } from 'react-native';

import { queryClient } from '@/lib/queryClient';
import { useAuthStore } from '@/store/auth.store';
import { usePushNotifications } from '@/hooks/use-push-notifications';
import { useSettingsStore } from '@/store/settings.store';

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ fade: true });

// ─── Splash animé JS ─────────────────────────────────────────────────────────
function AnimatedSplash({ onDone }: { onDone: () => void }) {
  const bgOpacity   = useRef(new Animated.Value(1)).current;
  const iconScale   = useRef(new Animated.Value(0.85)).current;
  const iconOpacity = useRef(new Animated.Value(0)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Entrée : icon scale-in + fade-in
    Animated.parallel([
      Animated.spring(iconScale,   { toValue: 1, useNativeDriver: true, tension: 60, friction: 8 }),
      Animated.timing(iconOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.timing(textOpacity, { toValue: 1, duration: 500, delay: 300, useNativeDriver: true }),
    ]).start();

    // Sortie après 1.2s
    const timer = setTimeout(() => {
      Animated.parallel([
        Animated.timing(iconScale,   { toValue: 1.1, duration: 350, useNativeDriver: true }),
        Animated.timing(iconOpacity, { toValue: 0,   duration: 350, useNativeDriver: true }),
        Animated.timing(textOpacity, { toValue: 0,   duration: 250, useNativeDriver: true }),
        Animated.timing(bgOpacity,   { toValue: 0,   duration: 400, delay: 100, useNativeDriver: true }),
      ]).start(onDone);
    }, 1200);

    return () => clearTimeout(timer);
  }, []);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.splash, { opacity: bgOpacity }]}>
      <Animated.Image
        source={require('../../assets/images/icon.png')}
        style={[styles.icon, { opacity: iconOpacity, transform: [{ scale: iconScale }] }]}
        resizeMode="contain"
      />
      <Animated.View style={{ opacity: textOpacity, alignItems: 'center', marginTop: 16 }}>
        <Text style={styles.appName}>FOLIO<Text style={styles.appNameAccent}> APP</Text></Text>
        <Text style={styles.appTagline}>Gérez vos finances simplement</Text>
      </Animated.View>
    </Animated.View>
  );
}

// ─── Contenu principal ────────────────────────────────────────────────────────
function AppContent() {
  const colorScheme = useColorScheme();
  usePushNotifications();

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(app)" />
      </Stack>
    </ThemeProvider>
  );
}

// ─── Root layout ──────────────────────────────────────────────────────────────
export default function RootLayout() {
  const { initialize, isLoading } = useAuthStore();
  const { loadSettings, isLoaded } = useSettingsStore();
  const [appReady, setAppReady]   = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    async function prepare() {
      await Promise.all([loadSettings(), initialize()]);
      await SplashScreen.hideAsync();
      setAppReady(true);
    }
    prepare();
  }, []);

  return (
    <View style={styles.root}>
      {appReady && splashDone && (
        <QueryClientProvider client={queryClient}>
          <AppContent />
        </QueryClientProvider>
      )}

      {!splashDone && (
        <AnimatedSplash onDone={() => setSplashDone(true)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0D0D0F' },
  splash: {
    backgroundColor: '#0D0D0F',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  icon: { width: 140, height: 140 },
  appName: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 2,
  },
  appNameAccent: { color: '#B5F23D' },
  appTagline: {
    fontSize: 13,
    color: '#888896',
    marginTop: 6,
    letterSpacing: 0.5,
  },
});
