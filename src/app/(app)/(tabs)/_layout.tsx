import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { Image } from 'react-native';

import { useColors } from '@/hooks/use-colors';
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
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.textSecondary,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: t('home'),
          tabBarIcon: ({ focused }) => (
            <TabIcon source={require('@/assets/images/tabIcons/home.png')} focused={focused} C={C} />
          ),
        }}
      />
      <Tabs.Screen
        name="accounts"
        options={{
          title: t('accounts'),
          tabBarIcon: ({ focused }) => (
            <TabIcon source={require('@/assets/images/tabIcons/explore.png')} focused={focused} C={C} />
          ),
        }}
      />
      <Tabs.Screen
        name="loans"
        options={{
          title: 'Prêts',
          tabBarIcon: ({ focused }) => (
            <Ionicons name="swap-horizontal-outline" size={24} color={focused ? C.accent : C.textSecondary} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('settings'),
          tabBarIcon: ({ focused }) => (
            <Ionicons name="settings-outline" size={24} color={focused ? C.accent : C.textSecondary} />
          ),
        }}
      />
    </Tabs>
  );
}
