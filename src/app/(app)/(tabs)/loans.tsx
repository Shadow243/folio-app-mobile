import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { DatePicker } from '@/components/date-picker';
import { ModalView } from '@/components/modal-view';
import { useState } from 'react';
import {
  Alert, Modal, RefreshControl, ScrollView,
  StyleSheet, TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useAccounts } from '@/hooks/use-accounts';
import { useCreateLoan, useLoans } from '@/hooks/use-loans';
import { useOrganisations } from '@/hooks/use-organisations';
import { useTranslation } from '@/lib/i18n';
import { getErrorMessage } from '@/lib/api';
import { Loan, LoanDirection } from '@/lib/types';
import { useOrgStore } from '@/store/organisation.store';
import { useLoanStore } from '@/store/loan.store';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(v: number, c: string): string {
  const n = v / 100;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ${c}`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}k ${c}`;
  return `${n.toLocaleString('fr-FR')} ${c}`;
}

function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / 86400000);
}

const PERIODS = [
  { value: 'monthly', label: 'Mensuel' },
  { value: 'weekly',  label: 'Hebdomadaire' },
  { value: 'annual',  label: 'Annuel' },
  { value: 'custom',  label: 'Personnalisé' },
];
const CURRENCIES = ['XOF', 'XAF', 'EUR', 'USD'];

// ─── Net Position Banner ──────────────────────────────────────────────────────

function NetPositionBanner({ loans }: { loans: Loan[] }) {
  const C  = useColors();
  if (loans.length === 0) return null;

  const currency = loans[0]?.currency ?? 'XOF';
  const iOwe     = loans.filter((l) => l.direction === 'borrowed').reduce((s, l) => s + l.amount_remaining, 0);
  const owedToMe = loans.filter((l) => l.direction === 'lent').reduce((s, l) => s + l.amount_remaining, 0);
  const net      = owedToMe - iOwe;
  const netColor = net >= 0 ? C.success : C.danger;

  return (
    <View style={[nb.card, { backgroundColor: C.surface, borderColor: C.border }]}>
      {/* Net position large */}
      <View style={nb.top}>
        <View style={{ flex: 1 }}>
          <ThemedText style={[nb.label, { color: C.textSecondary }]}>Position nette</ThemedText>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <ThemedText style={[nb.netAmount, { color: netColor }]}>
              {net >= 0 ? '+' : ''}{fmt(net, currency)}
            </ThemedText>
          </View>
          <ThemedText style={{ fontSize: 12, color: C.textSecondary, marginTop: 2 }}>
            {net >= 0 ? 'On vous doit plus que vous ne devez' : 'Vous devez plus que ce qu\'on vous doit'}
          </ThemedText>
        </View>
        <View style={[nb.badge, { backgroundColor: netColor + '18' }]}>
          <Ionicons name={net >= 0 ? 'trending-up-outline' : 'trending-down-outline'} size={24} color={netColor} />
        </View>
      </View>

      <View style={[nb.divider, { backgroundColor: C.border }]} />

      {/* Columns */}
      <View style={nb.cols}>
        <View style={nb.col}>
          <View style={[nb.colIcon, { backgroundColor: C.danger + '15' }]}>
            <Ionicons name="arrow-up-circle-outline" size={18} color={C.danger} />
          </View>
          <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>Je dois</ThemedText>
          <ThemedText style={{ fontSize: 16, fontWeight: '800', color: C.danger }}>{fmt(iOwe, currency)}</ThemedText>
        </View>
        <View style={[nb.colDivider, { backgroundColor: C.border }]} />
        <View style={nb.col}>
          <View style={[nb.colIcon, { backgroundColor: C.success + '15' }]}>
            <Ionicons name="arrow-down-circle-outline" size={18} color={C.success} />
          </View>
          <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>On me doit</ThemedText>
          <ThemedText style={{ fontSize: 16, fontWeight: '800', color: C.success }}>{fmt(owedToMe, currency)}</ThemedText>
        </View>
      </View>
    </View>
  );
}

// ─── Loan card (Timeline style) ───────────────────────────────────────────────

function LoanCard({ loan, onPress }: { loan: Loan; onPress: () => void }) {
  const C          = useColors();
  const isBorrowed = loan.direction === 'borrowed';
  const color      = isBorrowed ? C.danger : C.success;
  const days       = daysUntil(loan.due_date);
  const pct        = loan.progress_percent;

  const statusColor = loan.status === 'paid' ? C.success : loan.status === 'overdue' ? C.danger : C.warning;

  return (
    <TouchableOpacity style={[s.loanCard, { backgroundColor: C.surface, borderColor: C.border }]} onPress={onPress} activeOpacity={0.75}>
      {/* Direction indicator strip */}
      <View style={[s.loanStrip, { backgroundColor: color }]} />

      <View style={s.loanBody}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
          <View style={[s.loanIcon, { backgroundColor: color + '18' }]}>
            <Ionicons name={isBorrowed ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline'} size={20} color={color} />
          </View>
          <View style={{ flex: 1 }}>
            <ThemedText style={{ fontSize: 15, fontWeight: '700', color: C.text }} numberOfLines={1}>
              {loan.contact_name}
            </ThemedText>
            <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
              {loan.direction_label} · {loan.currency}
            </ThemedText>
          </View>
          {/* Countdown badge */}
          {days !== null && loan.status !== 'paid' && (
            <View style={[s.countdownBadge, { backgroundColor: days < 0 ? C.danger + '20' : days < 7 ? C.warning + '20' : C.border }]}>
              <ThemedText style={{ fontSize: 10, fontWeight: '800', color: days < 0 ? C.danger : days < 7 ? C.warning : C.textSecondary }}>
                {days < 0 ? `${Math.abs(days)}j+` : `${days}j`}
              </ThemedText>
            </View>
          )}
        </View>

        {/* Amount remaining - big */}
        <ThemedText style={[s.loanAmount, { color }]}>
          {fmt(loan.amount_remaining, loan.currency)}
        </ThemedText>
        <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>
          sur {fmt(loan.amount, loan.currency)} initial
        </ThemedText>

        {/* Progress bar */}
        <View style={s.progressWrap}>
          <View style={[s.progressBg, { backgroundColor: C.border }]}>
            <View style={[s.progressFill, { width: `${pct}%` as any, backgroundColor: loan.status === 'paid' ? C.success : color }]} />
          </View>
          <ThemedText style={{ fontSize: 11, color: C.textSecondary, minWidth: 36, textAlign: 'right' }}>{pct}%</ThemedText>
        </View>

        {/* Status */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={[s.statusBadge, { backgroundColor: statusColor + '18' }]}>
            <Ionicons
              name={loan.status === 'paid' ? 'checkmark-circle-outline' : loan.status === 'overdue' ? 'warning-outline' : 'time-outline'}
              size={12} color={statusColor}
            />
            <ThemedText style={{ fontSize: 11, color: statusColor, fontWeight: '600' }}>{loan.status_label}</ThemedText>
          </View>
          {loan.due_date && (
            <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
              Échéance : {new Date(loan.due_date).toLocaleDateString('fr-FR')}
            </ThemedText>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ─── Create loan modal ────────────────────────────────────────────────────────

function CreateLoanModal({ visible, onClose, organisationId, accounts }: {
  visible: boolean; onClose: () => void; organisationId: string;
  accounts: ReturnType<typeof useAccounts>['data'];
}) {
  const C      = useColors();
  const create = useCreateLoan(organisationId);
  const [direction, setDirection] = useState<LoanDirection>('borrowed');
  const [contact, setContact]     = useState('');
  const [phone, setPhone]         = useState('');
  const [amount, setAmount]       = useState('');
  const [currency, setCurrency]   = useState('XOF');
  const [accountId, setAccountId] = useState('');
  const [dueDate, setDueDate] = useState<Date | null>(null);
  const [description, setDesc]    = useState('');

  async function handleCreate() {
    if (!contact.trim() || !amount || parseFloat(amount) <= 0) {
      Alert.alert('Champs requis', 'Contact et montant sont obligatoires.'); return;
    }
    try {
      await create.mutateAsync({
        direction, contact_name: contact.trim(), contact_phone: phone.trim() || undefined,
        amount: Math.round(parseFloat(amount) * 100), currency,
        account_id: accountId || undefined,
        due_date: dueDate ? dueDate.toISOString().slice(0, 10) : undefined,
        description: description.trim() || undefined,
      });
      onClose(); setContact(''); setPhone(''); setAmount(''); setDueDate(''); setDesc('');
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView withKeyboard>
        <View style={[s.mHead, { borderBottomColor: C.border }]}>
          <TouchableOpacity onPress={onClose}><Ionicons name="chevron-back" size={24} color={C.accent} /></TouchableOpacity>
          <ThemedText style={{ fontSize: 17, fontWeight: '700', color: C.text }}>Nouveau prêt</ThemedText>
          <View style={{ width: 24 }} />
        </View>
        <ScrollView contentContainerStyle={s.mBody} keyboardShouldPersistTaps="handled">
          {/* Direction */}
          <View style={s.field}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Direction</ThemedText>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {([['borrowed', 'Je dois', 'arrow-up-circle-outline', C.danger],
                 ['lent',     'On me doit', 'arrow-down-circle-outline', C.success]] as const).map(([d, label, icon, clr]) => (
                <TouchableOpacity key={d} activeOpacity={0.75} style={{ flex: 1 }} onPress={() => setDirection(d as LoanDirection)}>
                  <View style={[s.dirChip, { borderColor: direction === d ? clr : C.border, backgroundColor: direction === d ? clr + '12' : C.surface }]}>
                    <Ionicons name={icon} size={18} color={direction === d ? clr : C.textSecondary} />
                    <ThemedText style={{ fontSize: 12, color: direction === d ? clr : C.textSecondary, fontWeight: '700' }}>{label}</ThemedText>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <AuthInput label="Nom du contact" placeholder="Ex: Jean Dupont" value={contact} onChangeText={setContact} autoCapitalize="words" />
          <AuthInput label="Téléphone (optionnel)" placeholder="+237 690 000 000" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <AuthInput label="Montant" placeholder="0" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />

          <View style={s.field}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Devise</ThemedText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {CURRENCIES.map((c) => (
                <TouchableOpacity key={c} activeOpacity={0.75}
                  style={[s.chip, { borderColor: currency === c ? C.accent : C.border, backgroundColor: C.surface }]}
                  onPress={() => setCurrency(c)}>
                  <ThemedText type="small" style={{ color: currency === c ? C.accent : C.textSecondary }}>{c}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {accounts && accounts.filter((a) => a.is_active).length > 0 && (
            <View style={s.field}>
              <ThemedText type="small" style={{ color: C.textSecondary }}>
                {direction === 'borrowed' ? 'Compte récepteur (optionnel)' : 'Compte source (optionnel)'}
              </ThemedText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {accounts.filter((a) => a.is_active).map((acc) => (
                  <TouchableOpacity key={acc.id} activeOpacity={0.75}
                    style={[s.chip, { borderColor: accountId === acc.id ? (acc.color ?? C.accent) : C.border, backgroundColor: C.surface }]}
                    onPress={() => setAccountId(accountId === acc.id ? '' : acc.id)}>
                    <ThemedText type="small" style={{ color: accountId === acc.id ? (acc.color ?? C.accent) : C.textSecondary }}>{acc.name}</ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          <DatePicker label="Date d'échéance (optionnel)" value={dueDate} onChange={setDueDate} mode="date" nullable />
          <AuthInput label="Description (optionnel)" placeholder="Notes..." value={description} onChangeText={setDesc} multiline />
          <AuthButton title="Enregistrer le prêt" onPress={handleCreate} loading={create.isPending} />
        </ScrollView>
      </ModalView>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function LoansScreen() {
  const C  = useColors();
  const t  = useTranslation();
  const qc = useQueryClient();
  const [filter, setFilter]   = useState<'all' | 'borrowed' | 'lent'>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { data: orgs = [] }     = useOrganisations();
  const { selectedOrgId }       = useOrgStore();
  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];

  const { data: accounts = [] }  = useAccounts(currentOrg?.id);
  const { data: loans = [], isLoading } = useLoans(
    currentOrg?.id, filter === 'all' ? undefined : filter as LoanDirection,
  );
  const setSelectedLoan = useLoanStore((s) => s.setSelected);

  const overdueCount = loans.filter((l) => l.status === 'overdue').length;

  async function onRefresh() {
    setRefreshing(true);
    await qc.invalidateQueries({ queryKey: ['loans', currentOrg?.id] });
    setRefreshing(false);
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
            <ThemedText style={{ fontSize: 28, fontWeight: '800', color: C.text, letterSpacing: -0.5 }}>Prêts</ThemedText>
            {overdueCount > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                <Ionicons name="warning-outline" size={13} color={C.danger} />
                <ThemedText style={{ fontSize: 13, color: C.danger, fontWeight: '600' }}>
                  {overdueCount} en retard
                </ThemedText>
              </View>
            )}
          </View>
          {currentOrg && (
            <TouchableOpacity style={[{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent }]} onPress={() => setShowCreate(true)}>
              <Ionicons name="add" size={20} color={C.accentFg} />
            </TouchableOpacity>
          )}
        </View>

        {/* Net position */}
        {!isLoading && loans.length > 0 && (
          <View style={{ paddingHorizontal: Spacing.four }}>
            <NetPositionBanner loans={loans} />
          </View>
        )}

        {/* Filter tabs */}
        <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: Spacing.four }}>
          {([['all', 'Tous'], ['borrowed', 'Je dois'], ['lent', 'On me doit']] as const).map(([f, label]) => (
            <TouchableOpacity key={f} activeOpacity={0.75}
              style={[s.filterTab, { backgroundColor: filter === f ? C.accent : C.surface, borderColor: filter === f ? C.accent : C.border }]}
              onPress={() => setFilter(f)}>
              <ThemedText style={{ fontSize: 13, fontWeight: '700', color: filter === f ? C.accentFg : C.textSecondary }}>{label}</ThemedText>
            </TouchableOpacity>
          ))}
        </View>

        {/* Skeleton */}
        {isLoading && (
          <View style={{ paddingHorizontal: Spacing.four, gap: 12 }}>
            {[1, 2, 3].map((i) => (
              <View key={i} style={[s.loanCard, { backgroundColor: C.surface, borderColor: C.border, flexDirection: 'row', overflow: 'hidden' }]}>
                <View style={{ width: 4, backgroundColor: C.border }} />
                <View style={{ flex: 1, padding: 14, gap: 10 }}>
                  <Skeleton width="55%" height={14} />
                  <Skeleton width="45%" height={22} />
                  <Skeleton width="100%" height={4} borderRadius={2} />
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Empty */}
        {!isLoading && loans.length === 0 && (
          <View style={{ margin: Spacing.four, borderRadius: 20, padding: Spacing.five, alignItems: 'center', gap: Spacing.two, borderWidth: 1, backgroundColor: C.surface, borderColor: C.border }}>
            <View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: C.accent + '15', alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}>
              <Ionicons name="swap-horizontal-outline" size={34} color={C.accent} />
            </View>
            <ThemedText type="smallBold" style={{ color: C.text }}>Aucun prêt</ThemedText>
            <ThemedText type="small" style={{ color: C.textSecondary, textAlign: 'center' }}>
              Enregistrez vos prêts et dettes pour ne rien oublier.
            </ThemedText>
          </View>
        )}

        {/* Loan list */}
        {!isLoading && loans.length > 0 && (
          <View style={{ paddingHorizontal: Spacing.four, gap: 12 }}>
            {loans.map((loan) => (
              <LoanCard key={loan.id} loan={loan} onPress={() => {
                setSelectedLoan(loan);
                router.push('/(app)/loan-detail');
              }} />
            ))}
          </View>
        )}
      </ScrollView>

      {currentOrg && (
        <CreateLoanModal visible={showCreate} onClose={() => setShowCreate(false)} organisationId={currentOrg.id} accounts={accounts} />
      )}
    </SafeAreaView>
  );
}

// ─── Net banner styles ────────────────────────────────────────────────────────
const nb = StyleSheet.create({
  card:      { borderRadius: 20, borderWidth: 1, padding: Spacing.three, gap: Spacing.three },
  top:       { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two },
  label:     { fontSize: 12, fontWeight: '500' },
  netAmount: { fontSize: 30, fontWeight: '900', letterSpacing: -0.5, lineHeight: 36, includeFontPadding: false },
  badge:     { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  divider:   { height: 1 },
  cols:      { flexDirection: 'row' },
  col:       { flex: 1, alignItems: 'center', gap: 5 },
  colIcon:   { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  colDivider:{ width: 1, alignSelf: 'stretch', marginHorizontal: 10 },
});

// ─── Screen styles ────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  loanCard:      { borderRadius: 18, borderWidth: 1, flexDirection: 'row', overflow: 'hidden' },
  loanStrip:     { width: 4 },
  loanBody:      { flex: 1, padding: 14, gap: 8 },
  loanIcon:      { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  loanAmount:    { fontSize: 24, fontWeight: '800', letterSpacing: -0.5, lineHeight: 30, includeFontPadding: false },
  countdownBadge:{ borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5 },
  progressWrap:  { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBg:    { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill:  { height: 6, borderRadius: 3 },
  statusBadge:   { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  filterTab:     { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  dirChip:       { borderRadius: 14, padding: 12, alignItems: 'center', gap: 6, borderWidth: 1 },
  mHead:         { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1 },
  mBody:         { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five },
  field:         { gap: 8 },
  chip:          { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1 },
});
