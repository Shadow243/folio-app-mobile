import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useColors } from '@/hooks/use-colors';
import { MessageShare } from '@/lib/types';
import { useOrgStore } from '@/store/organisation.store';

function fmt(centimes: number | null | undefined, currency: string | null | undefined): string {
  if (!centimes || !currency) return '';
  const n = centimes / 100;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ${currency}`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k ${currency}`;
  return `${n.toLocaleString('fr-FR')} ${currency}`;
}

export function ShareCard({ share }: { share: MessageShare }) {
  const C = useColors();
  const setSelectedOrgId = useOrgStore((s) => s.setSelectedOrgId);

  const isGroup = share.shareable_type === 'contribution_group';

  function handlePress() {
    setSelectedOrgId(share.organisation_id);
    router.push(isGroup ? '/(app)/contributions' : '/(app)/projects');
  }

  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={0.8} style={[s.card, { backgroundColor: C.background, borderColor: C.border }]}>
      <View style={[s.icon, { backgroundColor: C.accent + '15' }]}>
        <Ionicons name={isGroup ? 'people-outline' : 'folder-outline'} size={20} color={C.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
          {isGroup ? 'Cotisation partagée' : 'Projet partagé'}
        </ThemedText>
        <ThemedText style={{ fontWeight: '700', color: C.text }} numberOfLines={1}>
          {share.name}
        </ThemedText>
        <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>
          {isGroup
            ? `${share.type_label} · ${fmt(share.amount, share.currency)} / ${share.period_label}`
            : `Objectif : ${fmt(share.target_amount, share.currency)}`}
        </ThemedText>
      </View>
      <Ionicons name="chevron-forward" size={18} color={C.textSecondary} />
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    minWidth: 230,
  },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
