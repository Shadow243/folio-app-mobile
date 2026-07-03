import { Redirect, Stack } from 'expo-router';

import { useColors } from '@/hooks/use-colors';
import { useUserChannel } from '@/hooks/use-user-channel';
import { useAuthStore } from '@/store/auth.store';

export default function AppLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const C = useColors();

  // Abonnement temps réel permanent au canal de l'utilisateur pendant toute la session
  useUserChannel();

  if (!isAuthenticated) {
    return <Redirect href="/(auth)" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: C.background },
        animation: 'slide_from_right',
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen
        name="conversation/[id]"
        options={{
          headerShown: true,
          headerStyle: { backgroundColor: C.background },
          headerTintColor: C.text,
          headerShadowVisible: false,
          headerBackTitle: 'Retour',
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="conversation/new"
        options={{
          headerShown: true,
          title: 'Nouvelle discussion',
          headerStyle: { backgroundColor: C.background },
          headerTintColor: C.text,
          headerShadowVisible: false,
          headerBackTitle: 'Retour',
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="conversation/create-poll"
        options={{
          headerShown: true,
          title: 'Nouveau sondage',
          headerStyle: { backgroundColor: C.background },
          headerTintColor: C.text,
          headerShadowVisible: false,
          headerBackTitle: 'Retour',
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="conversation/share"
        options={{
          headerShown: true,
          title: 'Partager',
          headerStyle: { backgroundColor: C.background },
          headerTintColor: C.text,
          headerShadowVisible: false,
          headerBackTitle: 'Retour',
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="loan-detail"
        options={{
          headerShown: true,
          title: 'Détail du prêt',
          headerStyle: { backgroundColor: C.background },
          headerTintColor: C.text,
          headerShadowVisible: false,
          headerBackTitle: 'Retour',
          animation: 'slide_from_right',
        }}
      />
      <Stack.Screen
        name="transaction-detail"
        options={{
          headerShown: true,
          title: 'Transaction',
          headerStyle: { backgroundColor: C.background },
          headerTintColor: C.text,
          headerShadowVisible: false,
          headerBackTitle: 'Retour',
          animation: 'slide_from_right',
        }}
      />
    </Stack>
  );
}
