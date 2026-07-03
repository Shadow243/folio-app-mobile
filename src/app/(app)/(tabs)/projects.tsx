import { Ionicons } from '@expo/vector-icons';
import { DatePicker } from '@/components/date-picker';
import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert, Modal, RefreshControl, ScrollView, StyleSheet,
  TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ModalView } from '@/components/modal-view';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { AddTransactionModal } from '@/components/add-transaction-modal';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useCompleteProject, useCreateProject, useDeleteProject, useProjects, Project } from '@/hooks/use-projects';
import { useProjectTransactions } from '@/hooks/use-transactions';
import { useAccounts } from '@/hooks/use-accounts';
import { useOrganisations } from '@/hooks/use-organisations';
import { getErrorMessage } from '@/lib/api';
import { Transaction } from '@/lib/types';
import { useOrgStore } from '@/store/organisation.store';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(centimes: number, currency: string): string {
  const n = centimes / 100;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ${currency}`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}k ${currency}`;
  return `${n.toLocaleString('fr-FR')} ${currency}`;
}

const CURRENCIES = ['XOF', 'XAF', 'EUR', 'USD'];

const PROJECT_ICONS = [
  'home-outline', 'car-outline', 'school-outline', 'medkit-outline',
  'airplane-outline', 'restaurant-outline', 'business-outline', 'heart-outline',
  'gift-outline', 'construct-outline', 'laptop-outline', 'phone-portrait-outline',
];

const PROJECT_COLORS = [
  '#B5F23D', '#3B82F6', '#F59E0B', '#EF4444',
  '#8B5CF6', '#14B8A6', '#F97316', '#EC4899',
];

// ─── Mini transaction row ─────────────────────────────────────────────────────

function TxRow({ tx }: { tx: Transaction }) {
  const C = useColors();
  const isExpense  = tx.type === 'expense';
  const isIncome   = tx.type === 'income';
  const color      = isIncome ? C.success : isExpense ? C.danger : C.accent;
  const sign       = isIncome ? '+' : isExpense ? '−' : '↔';
  const dateStr    = new Date(tx.transacted_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

  return (
    <View style={[txS.row, { borderBottomColor: C.border }]}>
      <View style={[txS.dot, { backgroundColor: color + '20' }]}>
        <Ionicons name={isIncome ? 'arrow-down-circle-outline' : isExpense ? 'arrow-up-circle-outline' : 'swap-horizontal-outline'} size={14} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <ThemedText style={{ fontSize: 12, color: C.text, fontWeight: '600' }} numberOfLines={1}>
          {tx.description ?? tx.category ?? tx.type}
        </ThemedText>
        <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>
          {tx.account_name} · {dateStr}
        </ThemedText>
      </View>
      <ThemedText style={{ fontSize: 13, fontWeight: '700', color }}>
        {sign}{fmt(tx.amount, tx.currency)}
      </ThemedText>
    </View>
  );
}

const txS = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  dot: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});

// ─── Project card ─────────────────────────────────────────────────────────────

function ProjectCard({
  project, orgId, accounts,
}: { project: Project; orgId: string; accounts: ReturnType<typeof useAccounts>['data'] }) {
  const C        = useColors();
  const color    = project.color ?? C.accent;
  const pct      = project.progress_percent;
  const daysLeft = project.target_date
    ? Math.ceil((new Date(project.target_date.slice(0, 10) + 'T00:00:00').getTime() - Date.now()) / 86400000)
    : null;

  const complete = useCompleteProject(orgId);
  const del      = useDeleteProject(orgId);

  const [expanded, setExpanded]   = useState(false);
  const [showAdd, setShowAdd]     = useState(false);

  const { data: txList = [], isLoading: txLoading } = useProjectTransactions(
    expanded ? orgId : undefined,
    expanded ? project.id : undefined,
  );

  function handleComplete() {
    Alert.alert('Marquer comme terminé ?', `Le projet "${project.name}" sera clôturé.`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Terminer', onPress: async () => {
        try { await complete.mutateAsync(project.id); }
        catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
      }},
    ]);
  }

  function handleDelete() {
    Alert.alert('Supprimer', `Supprimer le projet "${project.name}" ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try { await del.mutateAsync(project.id); }
        catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
      }},
    ]);
  }

  return (
    <View style={[s.card, { backgroundColor: C.surface, borderColor: C.border, borderLeftColor: color }]}>
      {/* Header */}
      <View style={s.cardHeader}>
        <View style={[s.iconWrap, { backgroundColor: color + '20' }]}>
          <Ionicons name={project.icon as any} size={22} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <ThemedText type="smallBold" style={{ color: C.text }} numberOfLines={1}>{project.name}</ThemedText>
          {project.description && (
            <ThemedText style={{ fontSize: 12, color: C.textSecondary }} numberOfLines={1}>{project.description}</ThemedText>
          )}
        </View>
        {project.is_completed ? (
          <View style={[s.completedBadge, { backgroundColor: C.success + '20' }]}>
            <Ionicons name="checkmark-circle" size={14} color={C.success} />
            <ThemedText style={{ fontSize: 11, color: C.success, fontWeight: '600' }}>Terminé</ThemedText>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TouchableOpacity
              style={[s.addExpenseBtn, { backgroundColor: color + '18', borderColor: color + '40' }]}
              onPress={() => setShowAdd(true)} activeOpacity={0.75}>
              <Ionicons name="add" size={14} color={color} />
              <ThemedText style={{ fontSize: 11, color, fontWeight: '700' }}>Dépense</ThemedText>
            </TouchableOpacity>
            <TouchableOpacity onPress={handleDelete} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="trash-outline" size={16} color={C.textTertiary} />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Montants */}
      <View style={s.amounts}>
        <View>
          <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>Dépensé</ThemedText>
          <ThemedText style={{ fontSize: 20, fontWeight: '700', color }}>{fmt(project.spent, project.currency)}</ThemedText>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>Objectif</ThemedText>
          <ThemedText style={{ fontSize: 16, fontWeight: '600', color: C.text }}>{fmt(project.target_amount, project.currency)}</ThemedText>
        </View>
      </View>

      {/* Barre de progression */}
      <View style={[s.progressBg, { backgroundColor: C.border }]}>
        <View style={[s.progressFill, { width: `${Math.min(pct, 100)}%` as any, backgroundColor: pct >= 100 ? C.danger : color }]} />
      </View>

      {/* Footer */}
      <View style={s.cardFooter}>
        <ThemedText style={{ fontSize: 12, color: pct >= 100 ? C.danger : C.textSecondary, fontWeight: '600' }}>
          {pct}% · Reste {fmt(project.remaining, project.currency)}
        </ThemedText>
        <View style={s.footerRight}>
          {daysLeft !== null && !project.is_completed && (
            <ThemedText style={{ fontSize: 11, color: daysLeft < 0 ? C.danger : daysLeft < 7 ? C.warning : C.textSecondary }}>
              {daysLeft < 0 ? `${Math.abs(daysLeft)}j dépassé` : `${daysLeft}j restant`}
            </ThemedText>
          )}
          {!project.is_completed && (
            <TouchableOpacity
              style={[s.completeBtn, { backgroundColor: C.success + '18', borderColor: C.success + '40' }]}
              onPress={handleComplete} disabled={complete.isPending} activeOpacity={0.75}>
              <ThemedText style={{ fontSize: 11, color: C.success, fontWeight: '600' }}>
                {complete.isPending ? '...' : 'Terminer'}
              </ThemedText>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Expand / transactions */}
      <TouchableOpacity
        style={[s.expandBtn, { borderTopColor: C.border }]}
        onPress={() => setExpanded((v) => !v)} activeOpacity={0.7}>
        <ThemedText style={{ fontSize: 12, color: C.textSecondary, fontWeight: '600' }}>
          {project.transactions_count} transaction{project.transactions_count !== 1 ? 's' : ''}
        </ThemedText>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color={C.textSecondary} />
      </TouchableOpacity>

      {expanded && (
        <View style={{ marginTop: 4 }}>
          {txLoading && <Skeleton width="100%" height={32} borderRadius={8} />}
          {!txLoading && txList.length === 0 && (
            <ThemedText style={{ fontSize: 12, color: C.textSecondary, textAlign: 'center', paddingVertical: 8 }}>
              Aucune transaction liée — utilisez le bouton + Dépense
            </ThemedText>
          )}
          {txList.slice(0, 5).map((tx) => <TxRow key={tx.id} tx={tx} />)}
          {txList.length > 5 && (
            <ThemedText style={{ fontSize: 11, color: C.textSecondary, textAlign: 'center', paddingTop: 4 }}>
              +{txList.length - 5} autres transactions
            </ThemedText>
          )}
        </View>
      )}

      {/* Modal ajout dépense pré-liée au projet */}
      {showAdd && accounts && (
        <AddTransactionModal
          visible={showAdd}
          onClose={() => setShowAdd(false)}
          organisationId={orgId}
          accounts={accounts}
          defaultType="expense"
          defaultProjectId={project.id}
        />
      )}
    </View>
  );
}

// ─── Create project modal ─────────────────────────────────────────────────────

function CreateProjectModal({ visible, onClose, orgId }: { visible: boolean; onClose: () => void; orgId: string }) {
  const C      = useColors();
  const create = useCreateProject(orgId);

  const [name, setName]         = useState('');
  const [description, setDesc]  = useState('');
  const [target, setTarget]     = useState('');
  const [currency, setCurrency] = useState('XOF');
  const [color, setColor]       = useState(PROJECT_COLORS[0]);
  const [icon, setIcon]         = useState('folder-outline');
  const [date, setDate] = useState<Date | null>(null);

  async function handleCreate() {
    if (!name.trim() || !target || parseFloat(target) <= 0) {
      Alert.alert('Champs requis', 'Nom et montant objectif sont obligatoires.');
      return;
    }
    try {
      await create.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        target_amount: Math.round(parseFloat(target) * 100),
        currency,
        color,
        icon,
        target_date: date ? date.toISOString().slice(0, 10) : undefined,
      });
      onClose();
      setName(''); setDesc(''); setTarget(''); setDate(null);
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView withKeyboard>
        <View style={[s.modalHeader, { borderBottomColor: C.border }]}>
          <TouchableOpacity onPress={onClose}><Ionicons name="chevron-back" size={24} color={C.accent} /></TouchableOpacity>
          <ThemedText style={[s.modalTitle, { color: C.text }]}>Nouveau projet</ThemedText>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
          <AuthInput label="Nom du projet" placeholder="Ex: Construction maison" value={name} onChangeText={setName} autoCapitalize="words" />
          <AuthInput label="Description (optionnel)" placeholder="Quelques mots..." value={description} onChangeText={setDesc} multiline />
          <AuthInput label="Montant objectif" placeholder="0" value={target} onChangeText={setTarget} keyboardType="decimal-pad" />

          <View style={s.fieldGroup}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Devise</ThemedText>
            <View style={s.chipRow}>
              {CURRENCIES.map((c) => (
                <TouchableOpacity key={c} activeOpacity={0.75}
                  style={[s.chip, { backgroundColor: C.surface, borderColor: currency === c ? C.accent : C.border }]}
                  onPress={() => setCurrency(c)}>
                  <ThemedText type="small" style={{ color: currency === c ? C.accent : C.textSecondary }}>{c}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={s.fieldGroup}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Icône</ThemedText>
            <View style={s.iconGrid}>
              {PROJECT_ICONS.map((ic) => (
                <TouchableOpacity key={ic} activeOpacity={0.75}
                  style={[s.iconOption, { backgroundColor: icon === ic ? color + '25' : C.surface, borderColor: icon === ic ? color : C.border }]}
                  onPress={() => setIcon(ic)}>
                  <Ionicons name={ic as any} size={22} color={icon === ic ? color : C.textSecondary} />
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={s.fieldGroup}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Couleur</ThemedText>
            <View style={s.colorRow}>
              {PROJECT_COLORS.map((c) => (
                <TouchableOpacity key={c} activeOpacity={0.75}
                  style={[s.colorDot, { backgroundColor: c }, color === c && { borderWidth: 3, borderColor: C.text }]}
                  onPress={() => setColor(c)} />
              ))}
            </View>
          </View>

          <DatePicker label="Date limite (optionnel)" value={date} onChange={setDate} mode="date" nullable />

          <AuthButton title="Créer le projet" onPress={handleCreate} loading={create.isPending} />
        </ScrollView>
      </ModalView>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ProjectsScreen() {
  const C  = useColors();
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { data: orgs = [] }     = useOrganisations();
  const { selectedOrgId }       = useOrgStore();
  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];

  const { data: projects = [], isLoading } = useProjects(currentOrg?.id);
  const { data: accounts = [] }            = useAccounts(currentOrg?.id);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await qc.invalidateQueries({ queryKey: ['projects', currentOrg?.id] });
    setRefreshing(false);
  }, [qc, currentOrg?.id]);

  const active    = projects.filter((p) => !p.is_completed);
  const completed = projects.filter((p) => p.is_completed);

  const totalTarget = active.reduce((sum, p) => sum + p.target_amount, 0);
  const totalSpent  = active.reduce((sum, p) => sum + p.spent, 0);
  const primaryCurr = active[0]?.currency ?? 'XOF';

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.background }]} edges={['top', 'left', 'right']}>
      <View style={[s.header, { borderBottomColor: C.border }]}>
        <ThemedText style={[s.title, { color: C.text }]}>Projets</ThemedText>
        {currentOrg && (
          <TouchableOpacity style={[s.addBtn, { backgroundColor: C.accent }]} onPress={() => setShowCreate(true)}>
            <Ionicons name="add" size={18} color={C.accentFg} />
            <ThemedText style={{ color: C.accentFg, fontWeight: '700', fontSize: 14 }}>Nouveau</ThemedText>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} colors={[C.accent]} />}>

        {active.length > 0 && (
          <View style={[s.summary, { backgroundColor: C.surface, borderColor: C.border }]}>
            <View>
              <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>Total engagé</ThemedText>
              <ThemedText style={{ fontSize: 18, fontWeight: '700', color: C.text }}>{fmt(totalSpent, primaryCurr)}</ThemedText>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>{active.length} projet{active.length > 1 ? 's' : ''} actif{active.length > 1 ? 's' : ''}</ThemedText>
              <ThemedText style={{ fontSize: 14, fontWeight: '600', color: C.textSecondary }}>/ {fmt(totalTarget, primaryCurr)}</ThemedText>
            </View>
          </View>
        )}

        {isLoading && [1, 2].map((i) => (
          <View key={i} style={[s.card, { backgroundColor: C.surface, borderColor: C.border }]}>
            <Skeleton width="60%" height={14} />
            <Skeleton width="100%" height={6} borderRadius={3} style={{ marginTop: 16 }} />
          </View>
        ))}

        {!isLoading && projects.length === 0 && (
          <View style={[s.empty, { backgroundColor: C.surface, borderColor: C.border }]}>
            <View style={[s.emptyIcon, { backgroundColor: C.accent + '15' }]}>
              <Ionicons name="rocket-outline" size={32} color={C.accent} />
            </View>
            <ThemedText type="smallBold" style={{ color: C.text }}>Aucun projet</ThemedText>
            <ThemedText type="small" style={{ color: C.textSecondary, textAlign: 'center' }}>
              Créez un projet pour suivre vos dépenses vers un objectif : mariage, construction, voyage…
            </ThemedText>
          </View>
        )}

        {active.map((p) => (
          <ProjectCard key={p.id} project={p} orgId={currentOrg?.id ?? ''} accounts={accounts} />
        ))}

        {completed.length > 0 && (
          <>
            <ThemedText style={[s.sectionLabel, { color: C.textSecondary }]}>TERMINÉS</ThemedText>
            {completed.map((p) => (
              <ProjectCard key={p.id} project={p} orgId={currentOrg?.id ?? ''} accounts={accounts} />
            ))}
          </>
        )}
      </ScrollView>

      {currentOrg && (
        <CreateProjectModal visible={showCreate} onClose={() => setShowCreate(false)} orgId={currentOrg.id} />
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { fontSize: 26, fontWeight: '700' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: 12 },
  list: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two, gap: Spacing.two, paddingBottom: Spacing.five },
  sectionLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.8, paddingLeft: 4, marginTop: Spacing.two },

  summary: { borderRadius: 16, borderWidth: 1, padding: Spacing.three, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },

  card: { borderRadius: 16, borderWidth: 1, borderLeftWidth: 4, padding: Spacing.three, gap: 10 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconWrap: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  completedBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  addExpenseBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1 },
  amounts: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  progressBg: { height: 10, borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: 10, borderRadius: 5 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  completeBtn: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },
  expandBtn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },

  empty: { borderRadius: 20, padding: Spacing.five, alignItems: 'center', gap: Spacing.two, borderWidth: 1, marginTop: Spacing.three },
  emptyIcon: { width: 64, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },

  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1 },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalBody: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five },
  fieldGroup: { gap: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1 },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconOption: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  colorRow: { flexDirection: 'row', gap: 10 },
  colorDot: { width: 30, height: 30, borderRadius: 15 },
});
