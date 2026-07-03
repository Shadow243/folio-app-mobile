import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import {
  Alert, Animated, Modal, RefreshControl,
  ScrollView, StyleSheet, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ModalView } from '@/components/modal-view';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useCreateBudget, useDeleteBudget, useBudgets } from '@/hooks/use-budgets';
import { useOrganisations } from '@/hooks/use-organisations';
import { getErrorMessage } from '@/lib/api';
import { Budget, BudgetPeriod, BudgetStatus } from '@/lib/types';
import { useOrgStore } from '@/store/organisation.store';

// ─── Constants ────────────────────────────────────────────────────────────────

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
const CURRENCIES = ['XOF', 'XAF', 'EUR', 'USD'];
import { useAppSettings } from '@/hooks/use-app-settings';

// ─── Health score ─────────────────────────────────────────────────────────────

function BudgetHealthScore({ budgets }: { budgets: Budget[] }) {
  const C = useColors();
  if (budgets.length === 0) return null;

  const safe    = budgets.filter((b) => b.status === 'safe').length;
  const warning = budgets.filter((b) => b.status === 'warning').length;
  const over    = budgets.filter((b) => b.status === 'over').length;
  const score   = Math.round((safe / budgets.length) * 100);

  const scoreColor = score >= 80 ? C.success : score >= 50 ? C.warning : C.danger;
  const scoreLabel = score >= 80 ? 'Excellent' : score >= 50 ? 'Attention' : 'Critique';

  return (
    <View style={[hs.card, { backgroundColor: C.surface, borderColor: C.border }]}>
      <View style={hs.left}>
        <ThemedText style={[hs.scoreNum, { color: scoreColor }]}>{score}</ThemedText>
        <ThemedText style={{ fontSize: 18, fontWeight: '700', color: scoreColor }}>%</ThemedText>
        <ThemedText style={[hs.scoreLabel, { color: scoreColor }]}>{scoreLabel}</ThemedText>
      </View>
      <View style={[hs.divider, { backgroundColor: C.border }]} />
      <View style={hs.right}>
        <View style={hs.rightRow}>
          <View style={[hs.dot, { backgroundColor: C.success }]} />
          <ThemedText style={[hs.rightLabel, { color: C.textSecondary }]}>Dans les limites</ThemedText>
          <ThemedText style={[hs.rightNum, { color: C.text }]}>{safe}</ThemedText>
        </View>
        <View style={hs.rightRow}>
          <View style={[hs.dot, { backgroundColor: C.warning }]} />
          <ThemedText style={[hs.rightLabel, { color: C.textSecondary }]}>Proche limite</ThemedText>
          <ThemedText style={[hs.rightNum, { color: C.text }]}>{warning}</ThemedText>
        </View>
        <View style={hs.rightRow}>
          <View style={[hs.dot, { backgroundColor: C.danger }]} />
          <ThemedText style={[hs.rightLabel, { color: C.textSecondary }]}>Dépassé</ThemedText>
          <ThemedText style={[hs.rightNum, { color: C.text }]}>{over}</ThemedText>
        </View>
      </View>
    </View>
  );
}

// ─── Circular ring (pure View, no SVG) ────────────────────────────────────────

function RingProgress({ pct, color, size = 72 }: { pct: number; color: string; size?: number }) {
  const strokeW = size * 0.12;
  const inner   = size - strokeW * 2;
  // Simulate ring with border
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Background ring */}
      <View style={{
        width: size, height: size, borderRadius: size / 2,
        borderWidth: strokeW, borderColor: color + '20',
        position: 'absolute',
      }} />
      {/* Progress ring - approximation with rotation */}
      <View style={{
        width: size, height: size, borderRadius: size / 2,
        borderWidth: strokeW,
        borderColor: 'transparent',
        borderTopColor: pct > 0 ? color : 'transparent',
        borderRightColor: pct > 25 ? color : 'transparent',
        borderBottomColor: pct > 50 ? color : 'transparent',
        borderLeftColor: pct > 75 ? color : 'transparent',
        position: 'absolute',
        transform: [{ rotate: '-90deg' }],
      }} />
      <View style={{ alignItems: 'center' }}>
        <ThemedText style={{ fontSize: size * 0.22, fontWeight: '800', color, lineHeight: size * 0.26, includeFontPadding: false }}>
          {Math.min(pct, 999)}
        </ThemedText>
        <ThemedText style={{ fontSize: size * 0.13, color: color + 'AA', fontWeight: '600' }}>%</ThemedText>
      </View>
    </View>
  );
}

// ─── Budget card (ring style) ─────────────────────────────────────────────────

function BudgetCard({ budget, onDelete }: { budget: Budget; onDelete: () => void }) {
  const C     = useColors();
  const color = budget.status === 'over' ? C.danger : budget.status === 'warning' ? C.warning : C.success;
  const pct   = budget.progress_percent;

  return (
    <View style={[s.budgetCard, { backgroundColor: C.surface, borderColor: C.border }]}>
      {/* Left: ring */}
      <View style={s.budgetLeft}>
        <RingProgress pct={pct} color={color} size={76} />
      </View>

      {/* Right: info */}
      <View style={s.budgetRight}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <ThemedText style={{ fontSize: 15, fontWeight: '700', color: C.text }} numberOfLines={1}>
              {budget.name}
            </ThemedText>
            <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>{budget.category} · {budget.period_label}</ThemedText>
          </View>
          <TouchableOpacity onPress={onDelete} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="ellipsis-horizontal" size={16} color={C.textTertiary} />
          </TouchableOpacity>
        </View>

        <View style={s.budgetAmounts}>
          <View>
            <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>Dépensé</ThemedText>
            <ThemedText style={{ fontSize: 17, fontWeight: '800', color, lineHeight: 22, includeFontPadding: false }}>
              {fmt(budget.spent, budget.currency)}
            </ThemedText>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>Limite</ThemedText>
            <ThemedText style={{ fontSize: 15, fontWeight: '600', color: C.text }}>
              {fmt(budget.amount, budget.currency)}
            </ThemedText>
          </View>
        </View>

        {/* Thin progress bar */}
        <View style={[s.thinBar, { backgroundColor: C.border }]}>
          <View style={[s.thinFill, { width: `${Math.min(pct, 100)}%` as any, backgroundColor: color }]} />
        </View>

        {budget.is_over_budget ? (
          <ThemedText style={{ fontSize: 11, color: C.danger, fontWeight: '600' }}>
            ⚠ Dépassement de {fmt(budget.spent - budget.amount, budget.currency)}
          </ThemedText>
        ) : (
          <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
            Reste {fmt(budget.remaining, budget.currency)}
          </ThemedText>
        )}
      </View>
    </View>
  );
}

// ─── Create modal ─────────────────────────────────────────────────────────────

function CreateBudgetModal({ visible, onClose, organisationId }: {
  visible: boolean; onClose: () => void; organisationId: string;
}) {
  const C               = useColors();
  const create          = useCreateBudget(organisationId);
  const { data: settings } = useAppSettings();
  const CATEGORIES = settings?.transaction_categories ?? [];
  const CURR       = settings?.currencies.map((c) => c.code) ?? CURRENCIES;
  const [name, setName]         = useState('');
  const [category, setCategory] = useState('');
  const [amount, setAmount]     = useState('');
  const [currency, setCurrency] = useState('XOF');
  const [period, setPeriod]     = useState<BudgetPeriod>('monthly');
  const [threshold, setThresh]  = useState('80');

  async function handleCreate() {
    if (!name.trim() || !amount || parseFloat(amount) <= 0) {
      Alert.alert('Champs requis', 'Nom et montant sont obligatoires.'); return;
    }
    try {
      await create.mutateAsync({
        name: name.trim(), category, amount: Math.round(parseFloat(amount) * 100),
        currency, period, alert_threshold: parseInt(threshold) || 80,
      });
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

          <View style={s.field}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Catégorie</ThemedText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {CATEGORIES.map((c) => (
                <TouchableOpacity key={c} activeOpacity={0.75}
                  style={[s.chip, { borderColor: category === c ? C.accent : C.border, backgroundColor: category === c ? C.accent + '12' : C.surface }]}
                  onPress={() => setCategory(c)}>
                  <ThemedText type="small" style={{ color: category === c ? C.accent : C.textSecondary }}>{c}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <AuthInput label="Montant limite" placeholder="0" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />

          <View style={s.field}>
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

          <View style={s.field}>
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

          <AuthInput label={`Alerte à (%) — ${threshold}%`} placeholder="80" value={threshold} onChangeText={setThresh} keyboardType="number-pad" />
          <AuthButton title="Créer le budget" onPress={handleCreate} loading={create.isPending} />
        </ScrollView>
      </ModalView>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function BudgetsScreen() {
  const C  = useColors();
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { data: orgs = [] }     = useOrganisations();
  const { selectedOrgId }       = useOrgStore();
  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];

  const { data: budgets = [], isLoading } = useBudgets(currentOrg?.id);
  const deleteBudget = useDeleteBudget(currentOrg?.id ?? '');

  const totalBudgeted = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent    = budgets.reduce((s, b) => s + b.spent, 0);
  const currency      = budgets[0]?.currency ?? 'XOF';

  async function onRefresh() {
    setRefreshing(true);
    await qc.invalidateQueries({ queryKey: ['budgets', currentOrg?.id] });
    setRefreshing(false);
  }

  function handleDelete(budget: Budget) {
    Alert.alert('Supprimer', `Supprimer le budget "${budget.name}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
          try { await deleteBudget.mutateAsync(budget.id); }
          catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
        }
      },
    ]);
  }

  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: C.background }]} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={{ gap: Spacing.three, paddingBottom: Spacing.six }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} colors={[C.accent]} />}>

        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.four, paddingTop: Spacing.two }}>
          <View>
            <ThemedText style={{ fontSize: 28, fontWeight: '800', color: C.text, letterSpacing: -0.5 }}>Budgets</ThemedText>
            {budgets.length > 0 && (
              <ThemedText style={{ fontSize: 13, color: C.textSecondary, marginTop: 2 }}>
                {fmt(totalSpent, currency)} / {fmt(totalBudgeted, currency)} dépensé
              </ThemedText>
            )}
          </View>
          {currentOrg && (
            <TouchableOpacity style={[{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent }]} onPress={() => setShowCreate(true)}>
              <Ionicons name="add" size={20} color={C.accentFg} />
            </TouchableOpacity>
          )}
        </View>

        {/* Health score */}
        {!isLoading && budgets.length > 0 && (
          <View style={{ paddingHorizontal: Spacing.four }}>
            <BudgetHealthScore budgets={budgets} />
          </View>
        )}

        {/* Skeleton */}
        {isLoading && (
          <View style={{ paddingHorizontal: Spacing.four, gap: 12 }}>
            {[1, 2, 3].map((i) => (
              <View key={i} style={[s.budgetCard, { backgroundColor: C.surface, borderColor: C.border }]}>
                <Skeleton width={76} height={76} borderRadius={38} />
                <View style={{ flex: 1, gap: 10 }}>
                  <Skeleton width="60%" height={14} />
                  <Skeleton width="40%" height={20} />
                  <Skeleton width="100%" height={4} borderRadius={2} />
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Empty */}
        {!isLoading && budgets.length === 0 && (
          <View style={{ margin: Spacing.four, borderRadius: 20, padding: Spacing.five, alignItems: 'center', gap: Spacing.two, borderWidth: 1, backgroundColor: C.surface, borderColor: C.border }}>
            <View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: C.accent + '15', alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}>
              <Ionicons name="pie-chart-outline" size={34} color={C.accent} />
            </View>
            <ThemedText type="smallBold" style={{ color: C.text }}>Aucun budget</ThemedText>
            <ThemedText type="small" style={{ color: C.textSecondary, textAlign: 'center' }}>
              Définissez des limites par catégorie pour garder le contrôle de vos finances.
            </ThemedText>
          </View>
        )}

        {/* Budget list */}
        {!isLoading && budgets.length > 0 && (
          <View style={{ paddingHorizontal: Spacing.four, gap: 12 }}>
            {budgets.map((b) => <BudgetCard key={b.id} budget={b} onDelete={() => handleDelete(b)} />)}
          </View>
        )}
      </ScrollView>

      {currentOrg && (
        <CreateBudgetModal visible={showCreate} onClose={() => setShowCreate(false)} organisationId={currentOrg.id} />
      )}
    </SafeAreaView>
  );
}

// ─── Health score styles ──────────────────────────────────────────────────────
const hs = StyleSheet.create({
  card:       { borderRadius: 20, borderWidth: 1, padding: Spacing.three, flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  left:       { alignItems: 'center', width: 70 },
  scoreNum:   { fontSize: 34, fontWeight: '900', lineHeight: 40, includeFontPadding: false },
  scoreLabel: { fontSize: 11, fontWeight: '700', marginTop: 2 },
  divider:    { width: 1, alignSelf: 'stretch' },
  right:      { flex: 1, gap: 8 },
  rightRow:   { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot:        { width: 8, height: 8, borderRadius: 4 },
  rightLabel: { flex: 1, fontSize: 13 },
  rightNum:   { fontSize: 15, fontWeight: '700' },
});

// ─── Screen styles ────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  budgetCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, borderWidth: 1, padding: Spacing.three, gap: 14 },
  budgetLeft: { alignItems: 'center', justifyContent: 'center' },
  budgetRight:{ flex: 1, gap: 8 },
  budgetAmounts: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  thinBar:    { height: 4, borderRadius: 2, overflow: 'hidden' },
  thinFill:   { height: 4, borderRadius: 2 },
  mHead:      { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1 },
  mBody:      { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five },
  field:      { gap: 8 },
  chip:       { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1 },
});
