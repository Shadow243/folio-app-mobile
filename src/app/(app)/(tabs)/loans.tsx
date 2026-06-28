import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ModalView } from '@/components/modal-view';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(centimes: number, currency: string): string {
  const n = centimes / 100;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ${currency}`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k ${currency}`;
  return `${n.toLocaleString('fr-FR')} ${currency}`;
}

// ─── Loan card ────────────────────────────────────────────────────────────────

function LoanCard({ loan, onPress }: { loan: Loan; onPress: () => void }) {
  const C = useColors();
  const isBorrowed = loan.direction === 'borrowed';
  const directionColor = isBorrowed ? C.danger : C.success;
  const pct = loan.progress_percent;
  const statusColor =
    loan.status === 'paid' ? C.success :
    loan.status === 'overdue' ? C.danger : C.warning;

  return (
    <TouchableOpacity
      style={[s.loanCard, { backgroundColor: C.surface, borderColor: C.border, borderLeftColor: directionColor }]}
      onPress={onPress} activeOpacity={0.75}>

      <View style={s.loanCardHeader}>
        <View style={[s.directionBadge, { backgroundColor: directionColor + '18' }]}>
          <Ionicons
            name={isBorrowed ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline'}
            size={14} color={directionColor}
          />
          <ThemedText style={[s.directionText, { color: directionColor }]}>
            {loan.direction_label}
          </ThemedText>
        </View>
        <View style={[s.statusBadge, { backgroundColor: statusColor + '18' }]}>
          <ThemedText style={[s.statusText, { color: statusColor }]}>{loan.status_label}</ThemedText>
        </View>
      </View>

      <ThemedText style={[s.contactName, { color: C.text }]} numberOfLines={1}>
        {loan.contact_name}
      </ThemedText>

      <View style={s.amountRow}>
        <ThemedText style={[s.amountRemaining, { color: C.text }]}>
          {fmt(loan.amount_remaining, loan.currency)}
        </ThemedText>
        <ThemedText style={[s.amountTotal, { color: C.textSecondary }]}>
          / {fmt(loan.amount, loan.currency)}
        </ThemedText>
      </View>

      {/* Progress bar */}
      <View style={[s.progressBg, { backgroundColor: C.border }]}>
        <View style={[s.progressFill, { width: `${pct}%` as any, backgroundColor: pct === 100 ? C.success : directionColor }]} />
      </View>
      <ThemedText style={[s.progressText, { color: C.textSecondary }]}>{pct}% remboursé</ThemedText>

      {loan.due_date && (
        <ThemedText style={[s.dueDate, { color: loan.status === 'overdue' ? C.danger : C.textSecondary }]}>
          Échéance : {new Date(loan.due_date).toLocaleDateString('fr-FR')}
        </ThemedText>
      )}
    </TouchableOpacity>
  );
}

// ─── Create loan modal ────────────────────────────────────────────────────────

function CreateLoanModal({
  visible, onClose, organisationId, accounts,
}: {
  visible: boolean;
  onClose: () => void;
  organisationId: string;
  accounts: ReturnType<typeof useAccounts>['data'];
}) {
  const C = useColors();
  const create = useCreateLoan(organisationId);

  const [direction, setDirection]   = useState<LoanDirection>('borrowed');
  const [contact, setContact]       = useState('');
  const [phone, setPhone]           = useState('');
  const [amount, setAmount]         = useState('');
  const [currency, setCurrency]     = useState('XOF');
  const [accountId, setAccountId]   = useState('');
  const [dueDate, setDueDate]       = useState('');
  const [description, setDescription] = useState('');

  async function handleCreate() {
    if (!contact.trim() || !amount || parseFloat(amount) <= 0) {
      Alert.alert('Champs requis', 'Contact et montant sont obligatoires.');
      return;
    }
    try {
      await create.mutateAsync({
        direction,
        contact_name: contact.trim(),
        contact_phone: phone.trim() || undefined,
        amount: Math.round(parseFloat(amount) * 100),
        currency,
        account_id: accountId || undefined,
        due_date: dueDate || undefined,
        description: description.trim() || undefined,
      });
      onClose();
      setContact(''); setPhone(''); setAmount(''); setDueDate(''); setDescription('');
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView withKeyboard>
          <View style={[s.modalHeader, { borderBottomColor: C.border }]}>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="chevron-back" size={24} color={C.accent} />
            </TouchableOpacity>
            <ThemedText style={[s.modalTitle, { color: C.text }]}>Nouveau prêt</ThemedText>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
            {/* Direction */}
            <View style={s.fieldGroup}>
              <ThemedText type="small" style={{ color: C.textSecondary }}>Direction</ThemedText>
              <View style={s.directionRow}>
                {(['borrowed', 'lent'] as LoanDirection[]).map((d) => {
                  const color = d === 'borrowed' ? C.danger : C.success;
                  return (
                    <TouchableOpacity key={d} activeOpacity={0.75}
                      style={[s.directionChip, { backgroundColor: C.surface, borderColor: direction === d ? color : C.border }]}
                      onPress={() => setDirection(d)}>
                      <Ionicons
                        name={d === 'borrowed' ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline'}
                        size={20} color={direction === d ? color : C.textSecondary}
                      />
                      <ThemedText style={{ color: direction === d ? color : C.textSecondary, fontWeight: '600' }}>
                        {d === 'borrowed' ? 'Je dois' : 'On me doit'}
                      </ThemedText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <AuthInput label="Nom du contact" placeholder="Ex: Jean Dupont" value={contact} onChangeText={setContact} autoCapitalize="words" />
            <AuthInput label="Téléphone (optionnel)" placeholder="+237 690 000 000" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />

            <View style={s.amountRow2}>
              <View style={{ flex: 1 }}>
                <AuthInput label="Montant" placeholder="0" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
              </View>
              <View style={[s.currencyBox, { backgroundColor: C.surface, borderColor: C.border }]}>
                <ThemedText style={{ color: C.text, fontWeight: '700' }}>{currency}</ThemedText>
              </View>
            </View>

            {/* Devise */}
            <View style={s.fieldGroup}>
              <ThemedText type="small" style={{ color: C.textSecondary }}>Devise</ThemedText>
              <View style={s.chipRow}>
                {['XOF', 'XAF', 'EUR', 'USD'].map((c) => (
                  <TouchableOpacity key={c} activeOpacity={0.75}
                    style={[s.chip, { backgroundColor: C.surface, borderColor: currency === c ? C.accent : C.border }]}
                    onPress={() => setCurrency(c)}>
                    <ThemedText type="small" style={{ color: currency === c ? C.accent : C.textSecondary }}>{c}</ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Compte source */}
            {accounts && accounts.length > 0 && (
              <View style={s.fieldGroup}>
                <ThemedText type="small" style={{ color: C.textSecondary }}>
                  {direction === 'borrowed' ? 'Compte récepteur (optionnel)' : 'Compte source (optionnel)'}
                </ThemedText>
                <View style={s.chipRow}>
                  {accounts.filter(a => a.is_active).map((acc) => (
                    <TouchableOpacity key={acc.id} activeOpacity={0.75}
                      style={[s.chip, { backgroundColor: C.surface, borderColor: accountId === acc.id ? (acc.color ?? C.accent) : C.border }]}
                      onPress={() => setAccountId(accountId === acc.id ? '' : acc.id)}>
                      <ThemedText type="small" style={{ color: accountId === acc.id ? (acc.color ?? C.accent) : C.textSecondary }}>
                        {acc.name}
                      </ThemedText>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            <AuthInput label="Date d'échéance (optionnel)" placeholder="AAAA-MM-JJ" value={dueDate} onChangeText={setDueDate} />
            <AuthInput label="Description (optionnel)" placeholder="Notes..." value={description} onChangeText={setDescription} multiline />

            <AuthButton title="Enregistrer le prêt" onPress={handleCreate} loading={create.isPending} />
          </ScrollView>
      </ModalView>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function LoansScreen() {
  const C = useColors();
  const t = useTranslation();
  const [filter, setFilter] = useState<'all' | 'borrowed' | 'lent'>('all');
  const [showCreate, setShowCreate] = useState(false);

  const { data: orgs = [] }          = useOrganisations();
  const { selectedOrgId }            = useOrgStore();
  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];

  const { data: accounts = [] }      = useAccounts(currentOrg?.id);
  const { data: loans = [], isLoading } = useLoans(
    currentOrg?.id,
    filter === 'all' ? undefined : filter as LoanDirection,
  );
  const setSelectedLoan = useLoanStore((s) => s.setSelected);

  const borrowed = loans.filter((l) => l.direction === 'borrowed');
  const lent     = loans.filter((l) => l.direction === 'lent');
  const totalOwed     = borrowed.reduce((s, l) => s + l.amount_remaining, 0);
  const totalReceivable = lent.reduce((s, l) => s + l.amount_remaining, 0);

  const currency = loans[0]?.currency ?? 'XOF';

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.background }]} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={s.header}>
        <ThemedText style={[s.title, { color: C.text }]}>Prêts</ThemedText>
        {currentOrg && (
          <TouchableOpacity style={[s.addBtn, { backgroundColor: C.accent }]} onPress={() => setShowCreate(true)}>
            <Ionicons name="add" size={18} color={C.accentFg} />
            <ThemedText style={{ color: C.accentFg, fontWeight: '700', fontSize: 14 }}>Nouveau</ThemedText>
          </TouchableOpacity>
        )}
      </View>

      {/* Summary cards */}
      {loans.length > 0 && (
        <View style={[s.summaryRow, { paddingHorizontal: Spacing.four }]}>
          <View style={[s.summaryCard, { backgroundColor: C.danger + '12', borderColor: C.danger + '30' }]}>
            <ThemedText style={[s.summaryLabel, { color: C.danger }]}>Je dois</ThemedText>
            <ThemedText style={[s.summaryAmount, { color: C.danger }]}>{fmt(totalOwed, currency)}</ThemedText>
          </View>
          <View style={[s.summaryCard, { backgroundColor: C.success + '12', borderColor: C.success + '30' }]}>
            <ThemedText style={[s.summaryLabel, { color: C.success }]}>On me doit</ThemedText>
            <ThemedText style={[s.summaryAmount, { color: C.success }]}>{fmt(totalReceivable, currency)}</ThemedText>
          </View>
        </View>
      )}

      {/* Filter tabs */}
      <View style={[s.filterRow, { paddingHorizontal: Spacing.four }]}>
        {(['all', 'borrowed', 'lent'] as const).map((f) => (
          <TouchableOpacity key={f} activeOpacity={0.75}
            style={[s.filterChip, { backgroundColor: filter === f ? C.accent : C.surface, borderColor: filter === f ? C.accent : C.border }]}
            onPress={() => setFilter(f)}>
            <ThemedText style={{ color: filter === f ? C.accentFg : C.textSecondary, fontWeight: '600', fontSize: 13 }}>
              {f === 'all' ? 'Tous' : f === 'borrowed' ? 'Je dois' : 'On me doit'}
            </ThemedText>
          </TouchableOpacity>
        ))}
      </View>

      {/* List */}
      <ScrollView contentContainerStyle={s.list} showsVerticalScrollIndicator={false}>
        {isLoading ? (
          [1, 2, 3].map((i) => (
            <View key={i} style={[s.loanCard, { backgroundColor: C.surface, borderColor: C.border }]}>
              <Skeleton width={100} height={12} />
              <Skeleton width="70%" height={16} style={{ marginTop: 8 }} />
              <Skeleton width="100%" height={6} borderRadius={3} style={{ marginTop: 12 }} />
            </View>
          ))
        ) : loans.length === 0 ? (
          <View style={[s.empty, { backgroundColor: C.surface, borderColor: C.border }]}>
            <View style={[s.emptyIcon, { backgroundColor: C.accent + '15' }]}>
              <Ionicons name="swap-horizontal-outline" size={32} color={C.accent} />
            </View>
            <ThemedText type="smallBold" style={{ color: C.text }}>Aucun prêt</ThemedText>
            <ThemedText type="small" style={{ color: C.textSecondary, textAlign: 'center' }}>
              Enregistrez vos prêts et dettes pour ne rien oublier.
            </ThemedText>
          </View>
        ) : (
          loans.map((loan) => (
            <LoanCard
              key={loan.id}
              loan={loan}
              onPress={() => {
                setSelectedLoan(loan);
                router.push('/(app)/loan-detail');
              }}
            />
          ))
        )}
      </ScrollView>

      {currentOrg && (
        <CreateLoanModal
          visible={showCreate}
          onClose={() => setShowCreate(false)}
          organisationId={currentOrg.id}
          accounts={accounts}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three },
  title: { fontSize: 26, fontWeight: '700' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: 12 },

  summaryRow: { flexDirection: 'row', gap: Spacing.two, marginBottom: Spacing.two },
  summaryCard: { flex: 1, borderRadius: 14, padding: 12, borderWidth: 1 },
  summaryLabel: { fontSize: 11, fontWeight: '600' },
  summaryAmount: { fontSize: 17, fontWeight: '700', marginTop: 4 },

  filterRow: { flexDirection: 'row', gap: 8, marginBottom: Spacing.two },
  filterChip: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7, borderWidth: 1 },

  list: { paddingHorizontal: Spacing.four, gap: Spacing.two, paddingBottom: Spacing.five },

  loanCard: { borderRadius: 16, padding: Spacing.three, borderWidth: 1, borderLeftWidth: 3, gap: 8 },
  loanCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  directionBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  directionText: { fontSize: 11, fontWeight: '700' },
  statusBadge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontSize: 11, fontWeight: '600' },
  contactName: { fontSize: 17, fontWeight: '700' },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  amountRemaining: { fontSize: 20, fontWeight: '700' },
  amountTotal: { fontSize: 13 },
  progressBg: { height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: 6, borderRadius: 3 },
  progressText: { fontSize: 11 },
  dueDate: { fontSize: 12 },

  empty: { borderRadius: 20, padding: Spacing.five, alignItems: 'center', gap: Spacing.two, borderWidth: 1, marginTop: Spacing.three },
  emptyIcon: { width: 64, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },

  // Modal
  modal: { flex: 1 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1 },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalBody: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five },
  fieldGroup: { gap: 8 },
  directionRow: { flexDirection: 'row', gap: Spacing.two },
  directionChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, padding: 12, borderWidth: 1 },
  amountRow2: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-end' },
  currencyBox: { borderRadius: 14, borderWidth: 1, padding: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 0 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
});
