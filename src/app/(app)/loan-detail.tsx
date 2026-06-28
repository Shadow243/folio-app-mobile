import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ModalView } from '@/components/modal-view';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useAccounts } from '@/hooks/use-accounts';
import { useRepayLoan } from '@/hooks/use-loans';
import { useOrganisations } from '@/hooks/use-organisations';
import { getErrorMessage } from '@/lib/api';
import { useLoanStore } from '@/store/loan.store';
import { useOrgStore } from '@/store/organisation.store';

function fmt(centimes: number, currency: string): string {
  const n = centimes / 100;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ${currency}`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)}k ${currency}`;
  return `${n.toLocaleString('fr-FR')} ${currency}`;
}

// ─── Repay modal ──────────────────────────────────────────────────────────────

function RepayModal({
  visible, onClose, loanId, organisationId, loanCurrency, accounts,
}: {
  visible: boolean;
  onClose: () => void;
  loanId: string;
  organisationId: string;
  loanCurrency: string;
  accounts: { id: string; name: string; color: string | null; is_active: boolean }[];
}) {
  const C = useColors();
  const repay = useRepayLoan(organisationId, loanId);
  const [amount, setAmount]           = useState('');
  const [method, setMethod]           = useState<'account' | 'cash'>('cash');
  const [accountId, setAccountId]     = useState('');
  const [description, setDescription] = useState('');

  async function handleRepay() {
    if (!amount || parseFloat(amount) <= 0) { Alert.alert('Montant requis'); return; }
    if (method === 'account' && !accountId) { Alert.alert('Compte requis', 'Sélectionnez un compte.'); return; }
    try {
      await repay.mutateAsync({
        amount: Math.round(parseFloat(amount) * 100),
        payment_method: method,
        account_id: method === 'account' ? accountId : undefined,
        description: description.trim() || undefined,
      });
      onClose();
      setAmount(''); setDescription('');
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView withKeyboard>
          <View style={[s.modalHeader, { borderBottomColor: C.border }]}>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="chevron-back" size={24} color={C.accent} />
            </TouchableOpacity>
            <ThemedText style={[s.modalTitle, { color: C.text }]}>Remboursement</ThemedText>
            <View style={{ width: 24 }} />
          </View>

          <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
            <AuthInput
              label={`Montant (${loanCurrency})`}
              placeholder="0"
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
            />

            {/* Méthode */}
            <View style={s.fieldGroup}>
              <ThemedText type="small" style={{ color: C.textSecondary }}>Méthode de paiement</ThemedText>
              <View style={s.methodRow}>
                {([['cash', 'Espèces', 'cash-outline'], ['account', 'Compte', 'wallet-outline']] as const).map(([m, label, icon]) => (
                  <TouchableOpacity key={m} activeOpacity={0.75}
                    style={[s.methodChip, { backgroundColor: C.surface, borderColor: method === m ? C.accent : C.border }]}
                    onPress={() => setMethod(m)}>
                    <Ionicons name={icon} size={18} color={method === m ? C.accent : C.textSecondary} />
                    <ThemedText style={{ color: method === m ? C.accent : C.textSecondary, fontWeight: '600' }}>{label}</ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Compte (si méthode = account) */}
            {method === 'account' && (
              <View style={s.fieldGroup}>
                <ThemedText type="small" style={{ color: C.textSecondary }}>Compte utilisé</ThemedText>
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

            <AuthInput label="Note (optionnel)" placeholder="..." value={description} onChangeText={setDescription} multiline />
            <AuthButton title="Enregistrer le remboursement" onPress={handleRepay} loading={repay.isPending} />
          </ScrollView>
      </ModalView>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function LoanDetailScreen() {
  const C    = useColors();
  const loan = useLoanStore((s) => s.selected);
  const [showRepay, setShowRepay] = useState(false);

  const { data: orgs = [] }     = useOrganisations();
  const { selectedOrgId }       = useOrgStore();
  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];
  const { data: accounts = [] } = useAccounts(currentOrg?.id);

  if (!loan) {
    return (
      <SafeAreaView style={[s.container, { backgroundColor: C.background }]}>
        <ThemedText style={{ color: C.textSecondary, textAlign: 'center', marginTop: 40 }}>
          Prêt introuvable.
        </ThemedText>
      </SafeAreaView>
    );
  }

  const isBorrowed    = loan.direction === 'borrowed';
  const directionColor = isBorrowed ? C.danger : C.success;
  const statusColor   = loan.status === 'paid' ? C.success : loan.status === 'overdue' ? C.danger : C.warning;
  const isPaid        = loan.status === 'paid';

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.background }]} edges={['bottom']}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Montant principal */}
        <View style={[s.amountCard, { backgroundColor: directionColor + '10', borderColor: directionColor + '25' }]}>
          <View style={[s.amountIcon, { backgroundColor: directionColor + '22' }]}>
            <Ionicons
              name={isBorrowed ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline'}
              size={32} color={directionColor}
            />
          </View>
          <ThemedText style={[s.amountValue, { color: directionColor }]}>
            {fmt(loan.amount_remaining, loan.currency)}
          </ThemedText>
          <ThemedText style={[s.amountSub, { color: directionColor }]}>restant sur {fmt(loan.amount, loan.currency)}</ThemedText>
          <ThemedText style={[s.directionLabel, { color: directionColor }]}>{loan.direction_label}</ThemedText>
        </View>

        {/* Statut + progress */}
        <View style={[s.statusCard, { backgroundColor: C.surface, borderColor: C.border }]}>
          <View style={[s.statusBadgeRow, { backgroundColor: statusColor + '15', borderColor: statusColor + '35' }]}>
            <Ionicons name={isPaid ? 'checkmark-circle-outline' : 'time-outline'} size={16} color={statusColor} />
            <ThemedText style={[s.statusText, { color: statusColor }]}>{loan.status_label}</ThemedText>
          </View>
          <View style={[s.progressBg, { backgroundColor: C.border }]}>
            <View style={[s.progressFill, { width: `${loan.progress_percent}%` as any, backgroundColor: isPaid ? C.success : directionColor }]} />
          </View>
          <View style={s.progressInfo}>
            <ThemedText style={{ color: C.textSecondary, fontSize: 12 }}>{loan.progress_percent}% remboursé</ThemedText>
            <ThemedText style={{ color: C.textSecondary, fontSize: 12 }}>
              {fmt(loan.amount - loan.amount_remaining, loan.currency)} payé
            </ThemedText>
          </View>
        </View>

        {/* Informations */}
        <View style={[s.infoCard, { backgroundColor: C.surface, borderColor: C.border }]}>
          <InfoRow label="Contact" value={loan.contact_name} C={C} />
          {loan.contact_phone && <InfoRow label="Téléphone" value={loan.contact_phone} C={C} />}
          {loan.account_name  && <InfoRow label="Compte"    value={loan.account_name} C={C} />}
          <InfoRow label="Date du prêt" value={new Date(loan.loaned_at).toLocaleDateString('fr-FR', { year: 'numeric', month: 'long', day: 'numeric' })} C={C} />
          {loan.due_date && (
            <InfoRow label="Échéance" value={new Date(loan.due_date).toLocaleDateString('fr-FR', { year: 'numeric', month: 'long', day: 'numeric' })} color={loan.status === 'overdue' ? C.danger : undefined} C={C} />
          )}
          {loan.description && <InfoRow label="Note" value={loan.description} C={C} />}
        </View>

        {/* Remboursements */}
        {loan.repayments && loan.repayments.length > 0 && (
          <View style={s.section}>
            <ThemedText style={[s.sectionTitle, { color: C.text }]}>Historique des remboursements</ThemedText>
            {loan.repayments.map((r) => (
              <View key={r.id} style={[s.repaymentRow, { backgroundColor: C.surface, borderColor: C.border }]}>
                <View style={[s.repaymentIcon, { backgroundColor: C.success + '18' }]}>
                  <Ionicons name={r.payment_method === 'cash' ? 'cash-outline' : 'wallet-outline'} size={16} color={C.success} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <ThemedText type="smallBold" style={{ color: C.text }}>{fmt(r.amount, r.currency)}</ThemedText>
                  <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
                    {r.payment_method === 'cash' ? 'Espèces' : r.account_name ?? 'Compte'}
                    {' · '}{new Date(r.repaid_at).toLocaleDateString('fr-FR')}
                  </ThemedText>
                  {r.description && <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>{r.description}</ThemedText>}
                </View>
                <ThemedText type="smallBold" style={{ color: C.success }}>+{fmt(r.amount, r.currency)}</ThemedText>
              </View>
            ))}
          </View>
        )}

        {/* Bouton remboursement */}
        {!isPaid && (
          <TouchableOpacity
            style={[s.repayBtn, { backgroundColor: C.accent }]}
            onPress={() => setShowRepay(true)} activeOpacity={0.8}>
            <Ionicons name="checkmark-circle-outline" size={20} color={C.accentFg} />
            <ThemedText style={{ color: C.accentFg, fontWeight: '700', fontSize: 16 }}>Enregistrer un remboursement</ThemedText>
          </TouchableOpacity>
        )}
      </ScrollView>

      <RepayModal
        visible={showRepay}
        onClose={() => setShowRepay(false)}
        loanId={loan.id}
        organisationId={loan.organisation_id}
        loanCurrency={loan.currency}
        accounts={accounts}
      />
    </SafeAreaView>
  );
}

function InfoRow({ label, value, color, C }: { label: string; value: string; color?: string; C: ReturnType<typeof useColors> }) {
  return (
    <View style={[s.infoRow, { borderBottomColor: C.borderAlt }]}>
      <ThemedText style={[s.infoLabel, { color: C.textSecondary }]}>{label}</ThemedText>
      <ThemedText style={[s.infoValue, { color: color ?? C.text }]} numberOfLines={3}>{value}</ThemedText>
    </View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.six },

  amountCard: { borderRadius: 20, borderWidth: 1, padding: Spacing.four, alignItems: 'center', gap: 8 },
  amountIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  amountValue: { fontSize: 38, fontWeight: '800', letterSpacing: -0.5, lineHeight: 46, includeFontPadding: false },
  amountSub: { fontSize: 14, opacity: 0.8 },
  directionLabel: { fontSize: 13, fontWeight: '600', opacity: 0.7 },

  statusCard: { borderRadius: 16, borderWidth: 1, padding: Spacing.three, gap: Spacing.two },
  statusBadgeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, padding: 9, borderWidth: 1 },
  statusText: { fontWeight: '700', fontSize: 14 },
  progressBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  progressInfo: { flexDirection: 'row', justifyContent: 'space-between' },

  infoCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: Spacing.three, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  infoLabel: { fontSize: 14, flex: 0.45 },
  infoValue: { fontSize: 14, fontWeight: '600', flex: 0.55, textAlign: 'right' },

  section: { gap: Spacing.two },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  repaymentRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, padding: 12, borderWidth: 1 },
  repaymentIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },

  repayBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16, paddingVertical: 16 },

  // Modal
  modal: { flex: 1 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1 },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalBody: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five },
  fieldGroup: { gap: 8 },
  methodRow: { flexDirection: 'row', gap: Spacing.two },
  methodChip: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, padding: 13, borderWidth: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
});
