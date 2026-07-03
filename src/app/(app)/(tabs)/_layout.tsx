import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Image } from 'react-native';

import { useColors } from '@/hooks/use-colors';
import { useConversations } from '@/hooks/use-conversations';
import { useTranslation } from '@/lib/i18n';

function TabIcon({ source, focused, C }: {
  source: ReturnType<typeof require>;
  focused: boolean;
  C: ReturnType<typeof useColors>;
}) {
  return (
    <Image
      source={source}
      style={{ width: 24, height: 24, tintColor: focused ? C.accent : C.textSecondary }}
    />
  );
}

export default function TabsLayout() {
  const C = useColors();
  const t = useTranslation();
  const { data: conversations = [] } = useConversations();
  const unreadCount = conversations.reduce((sum, c) => sum + c.unread_count, 0);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: C.surface,
          borderTopColor: C.border,
          borderTopWidth: 1,
          height: 60,
          paddingBottom: 8,
        },
        tabBarActiveTintColor:   C.accent,
        tabBarInactiveTintColor: C.textSecondary,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
      }}>

      {/* 1. Accueil */}
      <Tabs.Screen
        name="index"
        options={{
          title: t('home'),
          tabBarIcon: ({ focused }) => (
            <TabIcon source={require('@/assets/images/tabIcons/home.png')} focused={focused} C={C} />
          ),
        }}
      />

      {/* 2. Chat */}
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          tabBarBadge: unreadCount > 0 ? (unreadCount > 9 ? '9+' : unreadCount) : undefined,
          tabBarIcon: ({ focused }) => (
            <Ionicons name="chatbubble-ellipses-outline" size={24} color={focused ? C.accent : C.textSecondary} />
          ),
        }}
      />

      {/* 3. Agenda */}
      <Tabs.Screen
        name="agenda"
        options={{
          title: 'Agenda',
          tabBarIcon: ({ focused }) => (
            <Ionicons name="calendar-outline" size={24} color={focused ? C.accent : C.textSecondary} />
          ),
        }}
      />

      {/* 4. Finances (Budgets + Projets + Cotisations regroupés) */}
      <Tabs.Screen
        name="finances"
        options={{
          title: 'Finances',
          tabBarIcon: ({ focused }) => (
            <Ionicons name="bar-chart-outline" size={24} color={focused ? C.accent : C.textSecondary} />
          ),
        }}
      />

      {/* 5. Stats */}
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Stats',
          tabBarIcon: ({ focused }) => (
            <Ionicons name="stats-chart-outline" size={24} color={focused ? C.accent : C.textSecondary} />
          ),
        }}
      />

      {/* 6. Prêts */}
      <Tabs.Screen
        name="loans"
        options={{
          title: 'Prêts',
          tabBarIcon: ({ focused }) => (
            <Ionicons name="swap-horizontal-outline" size={24} color={focused ? C.accent : C.textSecondary} />
          ),
        }}
      />

      {/* Écrans cachés (toujours dans le groupe, non affichés comme onglets) */}
      {/* Paramètres : accessible via l'icône dans le header de l'écran d'accueil, plus de place dans la tab bar pour le Chat */}
      <Tabs.Screen name="settings"      options={{ href: null }} />
      <Tabs.Screen name="accounts"      options={{ href: null }} />
      <Tabs.Screen name="budgets"       options={{ href: null }} />
      <Tabs.Screen name="projects"      options={{ href: null }} />
      <Tabs.Screen name="contributions" options={{ href: null }} />
    </Tabs>
  );
}
