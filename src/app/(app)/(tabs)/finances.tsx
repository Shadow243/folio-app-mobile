import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';

import BudgetsContent from '@/components/finances/budgets-content';
import ProjectsContent from '@/components/finances/projects-content';
import ContributionsContent from '@/components/finances/contributions-content';

const TABS = [
  { key: 'budgets',       label: 'Budgets',      icon: 'pie-chart-outline'        },
  { key: 'projects',      label: 'Projets',       icon: 'rocket-outline'           },
  { key: 'contributions', label: 'Cotisations',   icon: 'people-circle-outline'    },
] as const;

type TabKey = typeof TABS[number]['key'];

export default function FinancesScreen() {
  const C = useColors();
  const [activeTab, setActiveTab] = useState<TabKey>('budgets');

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.background }]} edges={['top', 'left', 'right']}>
      {/* Top tab bar */}
      <View style={[s.tabBar, { backgroundColor: C.surface, borderBottomColor: C.border }]}>
        {TABS.map((tab) => {
          const active = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[s.tab, active && { borderBottomColor: C.accent, borderBottomWidth: 2 }]}
              onPress={() => setActiveTab(tab.key)}
              activeOpacity={0.75}>
              <Ionicons name={tab.icon} size={16} color={active ? C.accent : C.textSecondary} />
              <ThemedText style={[s.tabLabel, { color: active ? C.accent : C.textSecondary }]}>
                {tab.label}
              </ThemedText>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Content */}
      <View style={{ flex: 1 }}>
        {activeTab === 'budgets'       && <BudgetsContent />}
        {activeTab === 'projects'      && <ProjectsContent />}
        {activeTab === 'contributions' && <ContributionsContent />}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.two,
  },
  tab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 12,
  },
  tabLabel: { fontSize: 13, fontWeight: '600' },
});
