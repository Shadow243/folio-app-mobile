import { Ionicons } from '@expo/vector-icons';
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

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useApproveTransaction, useRejectTransaction } from '@/hooks/use-transactions';
import { getErrorMessage } from '@/lib/api';
import { Transaction } from '@/lib/types';

// â”€â”€â”€ Helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function fmt(centimes: number): string {
  return (centimes / 100).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function DetailRow({ label, value, color }: { label: string; value: string; color?: string }) {
  const C = useColors();
  return (
    <View style={s.detailRow}>
      <ThemedText style={[s.detailLabel, { color: C.textSecondary }]}>{label}</ThemedText>
      <ThemedText style={[s.detailValue, { color: color ?? C.text }]} numberOfLines={3}>{value}</ThemedText>
    </View>
  );
}

// â”€â”€â”€ Reject modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function RejectSheet({
  visible,
  onClose,
  onConfirm,
  loading,
}: {
  visible: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
  loading: boolean;
}) {
  const C = useColors();
  const [reason, setReason] = useState('');

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <SafeAreaView style={[s.sheet, { backgroundColor: C.background }]}>
          <View style={[s.sheetHeader, { borderBottomColor: C.border }]}>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="chevron-back" size={24} color={C.accent} />
            </TouchableOpacity>
            <ThemedText style={[s.sheetTitle, { color: C.text }]}>Rejeter la transaction</ThemedText>
            <View style={{ width: 22 }} />
          </View>

          <View style={[s.sheetBody, { gap: Spacing.three }]}>
            <ThemedText style={{ color: C.textSecondary, lineHeight: 21 }}>
              Expliquez la raison du rejet (optionnel). Le soumetteur en sera informé.
            </ThemedText>

            <View style={[s.reasonInput, { backgroundColor: C.surface, borderColor: C.border }]}>
              <TextInput
                style={[s.reasonText, { color: C.text }]}
                placeholder="Raison du rejet..."
                placeholderTextColor={C.textTertiary}
                value={reason}
                onChangeText={setReason}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                selectionColor={C.accent}
              />
            </View>

            <View style={s.actionRow}>
              <TouchableOpacity
                style={[s.actionBtn, s.cancelBtn, { borderColor: C.border }]}
                onPress={onClose} activeOpacity={0.75}>
                <ThemedText style={{ color: C.textSecondary, fontWeight: '600' }}>Annuler</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.actionBtn, s.rejectBtn, { backgroundColor: C.danger }]}
                onPress={() => onConfirm(reason)}
                disabled={loading} activeOpacity={0.8}>
                <ThemedText style={{ color: '#FFFFFF', fontWeight: '700' }}>
                  {loading ? 'Rejet...' : 'Confirmer le rejet'}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// â”€â”€â”€ Main modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

interface Props {
  visible: boolean;
  transaction: Transaction | null;
  onClose: () => void;
  organisationId: string;
  isAdmin: boolean;
}

export function TransactionDetailModal({ visible, transaction: tx, onClose, organisationId, isAdmin }: Props) {
  const C = useColors();
  const [showReject, setShowReject] = useState(false);
  const approve = useApproveTransaction(organisationId);
  const reject  = useRejectTransaction(organisationId);

  if (!tx) return null;

  const isIncome  = tx.type === 'income';
  const isExpense = tx.type === 'expense';
  const isPending = tx.status === 'pending_approval';
  const amountColor = isIncome ? C.success : isExpense ? C.danger : C.accent;
  const sign = isIncome ? '+' : isExpense ? 'âˆ’' : 'â†”';

  const statusColor =
    tx.status === 'approved' ? C.success :
    tx.status === 'rejected' ? C.danger :
    C.warning;

  async function handleApprove() {
    try {
      await approve.mutateAsync(tx.id);
      onClose();
    } catch (e) {
      Alert.alert('Erreur', getErrorMessage(e));
    }
  }

  async function handleReject(reason: string) {
    try {
      await reject.mutateAsync({ id: tx.id, reason: reason || undefined });
      setShowReject(false);
      onClose();
    } catch (e) {
      Alert.alert('Erreur', getErrorMessage(e));
    }
  }

  return (
    <>
      <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
        <SafeAreaView style={[s.container, { backgroundColor: C.background }]}>
          {/* Header */}
          <View style={[s.header, { borderBottomColor: C.border }]}>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="chevron-back" size={24} color={C.accent} />
            </TouchableOpacity>
            <ThemedText style={[s.headerTitle, { color: C.text }]}>Détail</ThemedText>
            <View style={{ width: 22 }} />
          </View>

          <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
            {/* Montant */}
            <View style={[s.amountCard, { backgroundColor: amountColor + '12', borderColor: amountColor + '30' }]}>
              <View style={[s.amountIcon, { backgroundColor: amountColor + '22' }]}>
                <Ionicons
                  name={isIncome ? 'arrow-down-outline' : isExpense ? 'arrow-up-outline' : 'swap-horizontal-outline'}
                  size={28} color={amountColor}
                />
              </View>
              <ThemedText style={[s.amountText, { color: amountColor }]}>
                {sign} {fmt(tx.amount)} {tx.currency}
              </ThemedText>
              <ThemedText style={[s.typeText, { color: amountColor }]}>{tx.type_label}</ThemedText>
            </View>

            {/* Statut */}
            <View style={[s.statusBadge, { backgroundColor: statusColor + '18', borderColor: statusColor + '40' }]}>
              <Ionicons
                name={
                  tx.status === 'approved' ? 'checkmark-circle-outline' :
                  tx.status === 'rejected' ? 'close-circle-outline' :
                  'time-outline'
                }
                size={16} color={statusColor}
              />
              <ThemedText style={[s.statusText, { color: statusColor }]}>{tx.status_label}</ThemedText>
            </View>

            {/* Détails */}
            <View style={[s.detailCard, { backgroundColor: C.surface, borderColor: C.border }]}>
              {tx.account_name && <DetailRow label="Compte" value={tx.account_name} />}
              {tx.to_account_name && <DetailRow label="Vers" value={tx.to_account_name} />}
              {tx.category && <DetailRow label="Catégorie" value={tx.category} />}
              {tx.description && <DetailRow label="Description" value={tx.description} />}
              <DetailRow label="Référence" value={tx.reference ?? '—'} />
              <DetailRow label="Date" value={new Date(tx.transacted_at).toLocaleDateString('fr-FR', {
                year: 'numeric', month: 'long', day: 'numeric',
              })} />
              {tx.submitted_by && <DetailRow label="Soumis par" value={tx.submitted_by.full_name} />}
              {tx.approved_by && <DetailRow label="Approuvé par" value={tx.approved_by.full_name} color={C.success} />}
              {tx.rejection_reason && <DetailRow label="Motif de rejet" value={tx.rejection_reason} color={C.danger} />}
            </View>

            {/* Actions d'approbation (admin + pending) */}
            {isAdmin && isPending && (
              <View style={s.approvalSection}>
                <ThemedText style={[s.approvalTitle, { color: C.text }]}>
                  Action requise
                </ThemedText>
                <ThemedText style={{ color: C.textSecondary, fontSize: 13, lineHeight: 19 }}>
                  Cette transaction attend votre validation avant d'être appliquée au solde du compte.
                </ThemedText>

                <View style={s.actionRow}>
                  <TouchableOpacity
                    style={[s.actionBtn, s.rejectBtn, { backgroundColor: C.danger + '18', borderWidth: 1, borderColor: C.danger + '40' }]}
                    onPress={() => setShowReject(true)} activeOpacity={0.75}>
                    <Ionicons name="close-circle-outline" size={18} color={C.danger} />
                    <ThemedText style={{ color: C.danger, fontWeight: '700' }}>Rejeter</ThemedText>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[s.actionBtn, s.approveBtn, { backgroundColor: C.success }]}
                    onPress={handleApprove}
                    disabled={approve.isPending} activeOpacity={0.8}>
                    <Ionicons name="checkmark-circle-outline" size={18} color="#fff" />
                    <ThemedText style={{ color: '#fff', fontWeight: '700' }}>
                      {approve.isPending ? 'Approbation...' : 'Approuver'}
                    </ThemedText>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>

      <RejectSheet
        visible={showReject}
        onClose={() => setShowReject(false)}
        onConfirm={handleReject}
        loading={reject.isPending}
      />
    </>
  );
}

// â”€â”€â”€ Styles â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const s = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  body: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five },

  // Amount card
  amountCard: {
    borderRadius: 20, borderWidth: 1,
    padding: Spacing.four, alignItems: 'center', gap: Spacing.two,
  },
  amountIcon: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  amountText: { fontSize: 36, fontWeight: '700', letterSpacing: -0.5 },
  typeText: { fontSize: 13, fontWeight: '600', opacity: 0.8 },

  // Status badge
  statusBadge: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 14, padding: 10, borderWidth: 1,
  },
  statusText: { fontWeight: '700', fontSize: 14 },

  // Detail card
  detailCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  detailRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    paddingHorizontal: Spacing.three, paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#25252820',
  },
  detailLabel: { fontSize: 13, flex: 0.45 },
  detailValue: { fontSize: 13, fontWeight: '600', flex: 0.55, textAlign: 'right' },

  // Approval section
  approvalSection: { gap: Spacing.two },
  approvalTitle: { fontSize: 15, fontWeight: '700' },
  actionRow: { flexDirection: 'row', gap: Spacing.two, marginTop: 4 },
  actionBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, borderRadius: 14, paddingVertical: 13,
  },
  approveBtn: {},
  rejectBtn: {},
  cancelBtn: { borderWidth: 1 },

  // Sheet (reject modal)
  sheet: { flex: 1 },
  sheetHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1,
  },
  sheetTitle: { fontSize: 17, fontWeight: '700' },
  sheetBody: { padding: Spacing.four },
  reasonInput: { borderRadius: 14, borderWidth: 1, padding: Spacing.three, minHeight: 100 },
  reasonText: { fontSize: 15, lineHeight: 22 },
});

