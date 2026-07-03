import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, ScrollView, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { ContributionGroup, useContributions } from '@/hooks/use-contributions';
import { useSendMessage } from '@/hooks/use-messages';
import { Project, useProjects } from '@/hooks/use-projects';
import { getErrorMessage } from '@/lib/api';
import { useOrgStore } from '@/store/organisation.store';

function fmt(centimes: number, currency: string): string {
  const n = centimes / 100;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ${currency}`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k ${currency}`;
  return `${n.toLocaleString('fr-FR')} ${currency}`;
}

export default function ShareEntityScreen() {
  const C = useColors();
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const selectedOrgId = useOrgStore((s) => s.selectedOrgId);
  const send = useSendMessage(conversationId);

  const { data: groups = [], isLoading: groupsLoading } = useContributions(selectedOrgId ?? undefined);
  const { data: projects = [], isLoading: projectsLoading } = useProjects(selectedOrgId ?? undefined);

  async function shareGroup(group: ContributionGroup) {
    try {
      await send.mutateAsync({
        type: 'share',
        share: { shareable_type: 'contribution_group', shareable_id: group.id },
      });
      router.back();
    } catch (e) {
      Alert.alert('Erreur', getErrorMessage(e));
    }
  }

  async function shareProject(project: Project) {
    try {
      await send.mutateAsync({
        type: 'share',
        share: { shareable_type: 'project', shareable_id: project.id },
      });
      router.back();
    } catch (e) {
      Alert.alert('Erreur', getErrorMessage(e));
    }
  }

  const isEmpty = !groupsLoading && !projectsLoading && groups.length === 0 && projects.length === 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.background }} edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: 'Partager' }} />

      <ScrollView contentContainerStyle={{ padding: Spacing.four, gap: Spacing.four }}>
        {!selectedOrgId && (
          <ThemedText style={{ color: C.textSecondary, textAlign: 'center', marginTop: Spacing.five }}>
            Sélectionnez d'abord une organisation pour voir vos cotisations et projets.
          </ThemedText>
        )}

        {isEmpty && (
          <ThemedText style={{ color: C.textSecondary, textAlign: 'center', marginTop: Spacing.five }}>
            Aucune cotisation ni projet à partager pour cette organisation.
          </ThemedText>
        )}

        {groups.length > 0 && (
          <View style={{ gap: Spacing.two }}>
            <ThemedText type="smallBold" style={{ color: C.textSecondary }}>Cotisations & tontines</ThemedText>
            {groups.map((group) => (
              <TouchableOpacity
                key={group.id}
                onPress={() => shareGroup(group)}
                disabled={send.isPending}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 12,
                  borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface,
                  padding: Spacing.three,
                }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.accent + '15', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="people-outline" size={20} color={C.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText style={{ fontWeight: '700', color: C.text }}>{group.name}</ThemedText>
                  <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>
                    {group.type_label} · {fmt(group.amount, group.currency)} / {group.period_label}
                  </ThemedText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.textSecondary} />
              </TouchableOpacity>
            ))}
          </View>
        )}

        {projects.length > 0 && (
          <View style={{ gap: Spacing.two }}>
            <ThemedText type="smallBold" style={{ color: C.textSecondary }}>Projets</ThemedText>
            {projects.map((project) => (
              <TouchableOpacity
                key={project.id}
                onPress={() => shareProject(project)}
                disabled={send.isPending}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 12,
                  borderRadius: 14, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface,
                  padding: Spacing.three,
                }}>
                <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.accent + '15', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="folder-outline" size={20} color={C.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText style={{ fontWeight: '700', color: C.text }}>{project.name}</ThemedText>
                  <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>
                    Objectif : {fmt(project.target_amount, project.currency)}
                  </ThemedText>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.textSecondary} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
