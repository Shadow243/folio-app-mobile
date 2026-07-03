import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, Modal, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ModalView } from '@/components/modal-view';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useAppSettings } from '@/hooks/use-app-settings';
import { useCreateBudget, useDeleteBudget, useBudgets } from '@/hooks/use-budgets';
import { useOrganisations } from '@/hooks/use-organisations';
import { getErrorMessage } from '@/lib/api';
import { Budget, BudgetPeriod, BudgetStatus } from '@/lib/types';
import { useOrgStore } from '@/store/organisation.store';

function fmt(v: number, c: string): string {
  const n = v / 100;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ${c}`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}k ${c}`;
  return `${n.toLocaleString('fr-FR')} ${c}`;
}

const PERIODS: { value: BudgetPeriod; label: string }[] = [
  { value: 'monthly', label: 'Mensuel' },
  { value: 'weekly',  label: 'Hebdo' },
  { value: 'annual',  label: 'Annuel' },
  { value: 'custom',  label: 'Personnalisé' },
];

function BudgetCard({ budget, onDelete }: { budget: Budget; onDelete: () => void }) {
  const C     = useColors();
  const color = budget.status === 'over' ? C.danger : budget.status === 'warning' ? C.warning : C.success;
  const pct   = budget.progress_percent;

  return (
    <View style={[s.card, { backgroundColor: C.surface, borderColor: C.border }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {/* Ring */}
        <View style={[s.ring, { borderColor: color + '30' }]}>
          <View style={[s.ringInner, { borderColor: color, borderWidth: pct > 75 ? 4 : pct > 50 ? 3 : pct > 25 ? 2 : 1 }]} />
          <View style={s.ringCenter}>
            <ThemedText style={{ fontSize: 14, fontWeight: '900', color, lineHeight: 17, includeFontPadding: false }}>{pct}</ThemedText>
            <ThemedText style={{ fontSize: 9, color: color + 'AA', fontWeight: '700' }}>%</ThemedText>
          </View>
        </View>
        {/* Info */}
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <ThemedText style={{ fontSize: 14, fontWeight: '700', color: C.text }} numberOfLines={1}>{budget.name}</ThemedText>
            <TouchableOpacity onPress={onDelete} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="trash-outline" size={14} color={C.textTertiary} />
            </TouchableOpacity>
          </View>
          <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>{budget.category} · {budget.period_label}</ThemedText>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
            <ThemedText style={{ fontSize: 15, fontWeight: '800', color }}>{fmt(budget.spent, budget.currency)}</ThemedText>
            <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>/ {fmt(budget.amount, budget.currency)}</ThemedText>
          </View>
          <View style={[s.bar, { backgroundColor: C.border }]}>
            <View style={[s.barFill, { width: `${Math.min(pct, 100)}%` as any, backgroundColor: color }]} />
          </View>
          {budget.is_over_budget
            ? <ThemedText style={{ fontSize: 10, color: C.danger, fontWeight: '600' }}>⚠ Dépassé de {fmt(budget.spent - budget.amount, budget.currency)}</ThemedText>
            : <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>Reste {fmt(budget.remaining, budget.currency)} · Se met à jour auto via les dépenses</ThemedText>
          }
        </View>
      </View>
    </View>
  );
}

function CreateModal({ visible, onClose, orgId }: { visible: boolean; onClose: () => void; orgId: string }) {
  const C = useColors();
  const create = useCreateBudget(orgId);
  const { data: settings } = useAppSettings();
  const CATEGORIES = settings?.transaction_categories ?? [];
  const CURR = settings?.currencies.map((c) => c.code) ?? ['XOF', 'XAF', 'EUR'];
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('XOF');
  const [period, setPeriod] = useState<BudgetPeriod>('monthly');

  async function handleCreate() {
    if (!name.trim() || !amount || parseFloat(amount) <= 0) { Alert.alert('Champs requis'); return; }
    try {
      await create.mutateAsync({ name: name.trim(), category, amount: Math.round(parseFloat(amount) * 100), currency, period });
      onClose(); setName(''); setAmount('');
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView withKeyboard>
        <View style={[s.mHead, { borderBottomColor: C.border }]}>
          <TouchableOpacity onPress={onClose}><Ionicons name="chevron-back" size={24} color={C.accent} /></TouchableOpacity>
          <ThemedText style={{ fontSize: 17, fontWeight: '700', color: C.text }}>Nouveau budget</ThemedText>
          <View style={{ width: 24 }} />
        </View>
        <ScrollView contentContainerStyle={s.mBody} keyboardShouldPersistTaps="handled">
          <AuthInput label="Nom" placeholder="Ex: Alimentation Juillet" value={name} onChangeText={setName} autoCapitalize="words" />
          <View style={{ gap: 8 }}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Catégorie</ThemedText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {CATEGORIES.map((c) => (
                <TouchableOpacity key={c} activeOpacity={0.75}
                  style={[s.chip, { borderColor: category === c ? C.accent : C.border, backgroundColor: category === c ? C.accent + '12' : C.surface }]}
                  onPress={() => setCategory(c === category ? '' : c)}>
                  <ThemedText type="small" style={{ color: category === c ? C.accent : C.textSecondary }}>{c}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <AuthInput label="Montant limite" placeholder="0" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
          <View style={{ gap: 8 }}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Devise</ThemedText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {CURR.map((c) => (
                <TouchableOpacity key={c} activeOpacity={0.75}
                  style={[s.chip, { borderColor: currency === c ? C.accent : C.border, backgroundColor: C.surface }]}
                  onPress={() => setCurrency(c)}>
                  <ThemedText type="small" style={{ color: currency === c ? C.accent : C.textSecondary }}>{c}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={{ gap: 8 }}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Période</ThemedText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {PERIODS.map((p) => (
                <TouchableOpacity key={p.value} activeOpacity={0.75}
                  style={[s.chip, { borderColor: period === p.value ? C.accent : C.border, backgroundColor: period === p.value ? C.accent : C.surface }]}
                  onPress={() => setPeriod(p.value)}>
                  <ThemedText type="small" style={{ color: period === p.value ? C.accentFg : C.textSecondary, fontWeight: '600' }}>{p.label}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>
          <View style={[s.infoBox, { backgroundColor: C.info + '12', borderColor: C.info + '30' }]}>
            <Ionicons name="information-circle-outline" size={16} color={C.info} />
            <ThemedText style={{ flex: 1, fontSize: 12, color: C.info, lineHeight: 18 }}>
              Le budget se met à jour automatiquement quand tu ajoutes une dépense approuvée dans la même catégorie.
            </ThemedText>
          </View>
          <AuthButton title="Créer le budget" onPress={handleCreate} loading={create.isPending} />
        </ScrollView>
      </ModalView>
    </Modal>
  );
}

export default function BudgetsContent() {
  const C = useColors();
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { data: orgs = [] } = useOrganisations();
  const { selectedOrgId }   = useOrgStore();
  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];
  const { data: budgets = [], isLoading } = useBudgets(currentOrg?.id);
  const del = useDeleteBudget(currentOrg?.id ?? '');

  function handleDelete(b: Budget) {
    Alert.alert('Supprimer', `Supprimer "${b.name}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try { await del.mutateAsync(b.id); } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
      }},
    ]);
  }

  return (
    <>
      <View style={[s.subHeader, { borderBottomColor: C.border }]}>
        <ThemedText style={{ fontSize: 15, fontWeight: '700', color: C.text }}>
          {budgets.length} budget{budgets.length > 1 ? 's' : ''}
        </ThemedText>
        {currentOrg && (
          <TouchableOpacity style={[s.addBtn, { backgroundColor: C.accent }]} onPress={() => setShowCreate(true)}>
            <Ionicons name="add" size={16} color={C.accentFg} />
            <ThemedText style={{ color: C.accentFg, fontWeight: '700', fontSize: 13 }}>Nouveau</ThemedText>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: Spacing.three, gap: 10, paddingBottom: Spacing.six }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await qc.invalidateQueries({ queryKey: ['budgets'] }); setRefreshing(false); }} tintColor={C.accent} colors={[C.accent]} />}>

        {isLoading && [1,2,3].map((i) => (
          <View key={i} style={[s.card, { backgroundColor: C.surface, borderColor: C.border }]}>
            <Skeleton width="60%" height={13} /><Skeleton width="40%" height={20} style={{ marginTop: 6 }} />
          </View>
        ))}

        {!isLoading && budgets.length === 0 && (
          <View style={{ alignItems: 'center', paddingVertical: Spacing.five, gap: Spacing.two }}>
            <Ionicons name="pie-chart-outline" size={40} color={C.textSecondary} />
            <ThemedText style={{ color: C.textSecondary }}>Aucun budget</ThemedText>
          </View>
        )}

        {budgets.map((b) => <BudgetCard key={b.id} budget={b} onDelete={() => handleDelete(b)} />)}
      </ScrollView>

      {currentOrg && <CreateModal visible={showCreate} onClose={() => setShowCreate(false)} orgId={currentOrg.id} />}
    </>
  );
}

const s = StyleSheet.create({
  subHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderBottomWidth: StyleSheet.hairlineWidth },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.two, paddingVertical: 6, borderRadius: 10 },
  card: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 8 },
  ring: { width: 64, height: 64, borderRadius: 32, borderWidth: 8, alignItems: 'center', justifyContent: 'center' },
  ringInner: { position: 'absolute', width: 64, height: 64, borderRadius: 32 },
  ringCenter: { alignItems: 'center' },
  bar: { height: 4, borderRadius: 2, overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2 },
  mHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1 },
  mBody: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five },
  chip: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1 },
  infoBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 12, padding: 10, borderWidth: 1 },
});
