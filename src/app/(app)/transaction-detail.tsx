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
import { useTransactionStore } from '@/store/transaction.store';
import { router } from 'expo-router';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(centimes: number): string {
  return (centimes / 100).toLocaleString('fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}

function Row({ label, value, color }: { label: string; value: string; color?: string }) {
  const C = useColors();
  return (
    <View style={[s.row, { borderBottomColor: C.borderAlt }]}>
      <ThemedText style={[s.rowLabel, { color: C.textSecondary }]}>{label}</ThemedText>
      <ThemedText style={[s.rowValue, { color: color ?? C.text }]} numberOfLines={3}>{value}</ThemedText>
    </View>
  );
}

// ─── Reject modal ─────────────────────────────────────────────────────────────

function RejectModal({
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
      <ModalView withKeyboard>
          <View style={[s.rejectHeader, { borderBottomColor: C.border }]}>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="chevron-back" size={24} color={C.accent} />
            </TouchableOpacity>
            <ThemedText style={[s.rejectTitle, { color: C.text }]}>Rejeter</ThemedText>
            <View style={{ width: 24 }} />
          </View>
          <View style={s.rejectBody}>
            <ThemedText style={{ color: C.textSecondary, lineHeight: 21, marginBottom: Spacing.two }}>
              Motif du rejet (optionnel) — le soumetteur en sera informé.
            </ThemedText>
            <View style={[s.textAreaWrap, { backgroundColor: C.surface, borderColor: C.border }]}>
              <TextInput
                style={[s.textArea, { color: C.text }]}
                placeholder="Raison..."
                placeholderTextColor={C.textTertiary}
                value={reason}
                onChangeText={setReason}
                multiline
                textAlignVertical="top"
                selectionColor={C.accent}
              />
            </View>
            <View style={s.rejectBtns}>
              <TouchableOpacity
                style={[s.btn, { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border }]}
                onPress={onClose} activeOpacity={0.75}>
                <ThemedText style={{ color: C.textSecondary, fontWeight: '600' }}>Annuler</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.btn, { backgroundColor: C.danger }]}
                onPress={() => onConfirm(reason)}
                disabled={loading} activeOpacity={0.8}>
                <ThemedText style={{ color: '#fff', fontWeight: '700' }}>
                  {loading ? '...' : 'Confirmer'}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>
      </ModalView>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function TransactionDetailScreen() {
  const C  = useColors();
  const tx = useTransactionStore((s) => s.selected);
  const [showReject, setShowReject] = useState(false);

  const approve = useApproveTransaction(tx?.organisation_id ?? '');
  const reject  = useRejectTransaction(tx?.organisation_id ?? '');

  if (!tx) {
    return (
      <SafeAreaView style={[s.container, { backgroundColor: C.background }]}>
        <ThemedText style={{ color: C.textSecondary, textAlign: 'center', marginTop: 40 }}>
          Transaction introuvable.
        </ThemedText>
      </SafeAreaView>
    );
  }

  const isIncome  = tx.type === 'income';
  const isExpense = tx.type === 'expense';
  const isPending = tx.status === 'pending_approval';
  const amountColor = isIncome ? C.success : isExpense ? C.danger : C.accent;
  const sign = isIncome ? '+' : isExpense ? '−' : '↔';
  const statusColor =
    tx.status === 'approved' ? C.success :
    tx.status === 'rejected' ? C.danger : C.warning;

  async function handleApprove() {
    try {
      await approve.mutateAsync(tx.id);
      router.back();
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  async function handleReject(reason: string) {
    try {
      await reject.mutateAsync({ id: tx.id, reason: reason || undefined });
      setShowReject(false);
      router.back();
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.background }]} edges={['bottom']}>
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Montant central */}
        <View style={[s.amountBlock, { backgroundColor: amountColor + '12', borderColor: amountColor + '25' }]}>
          <View style={[s.amountIcon, { backgroundColor: amountColor + '25' }]}>
            <Ionicons
              name={isIncome ? 'arrow-down-outline' : isExpense ? 'arrow-up-outline' : 'swap-horizontal-outline'}
              size={30} color={amountColor}
            />
          </View>
          <ThemedText style={[s.amountValue, { color: amountColor }]}>
            {sign} {fmt(tx.amount)}
          </ThemedText>
          <ThemedText style={[s.amountCurrency, { color: amountColor }]}>{tx.currency}</ThemedText>
          <ThemedText style={[s.amountType, { color: amountColor }]}>{tx.type_label}</ThemedText>
        </View>

        {/* Statut */}
        <View style={[s.statusRow, { backgroundColor: statusColor + '15', borderColor: statusColor + '35' }]}>
          <Ionicons
            name={
              tx.status === 'approved' ? 'checkmark-circle-outline' :
              tx.status === 'rejected' ? 'close-circle-outline' : 'time-outline'
            }
            size={17} color={statusColor}
          />
          <ThemedText style={[s.statusText, { color: statusColor }]}>{tx.status_label}</ThemedText>
        </View>

        {/* Détails */}
        <View style={[s.card, { backgroundColor: C.surface, borderColor: C.border }]}>
          {tx.account_name    && <Row label="Compte"       value={tx.account_name} />}
          {tx.to_account_name && <Row label="Vers"         value={tx.to_account_name} />}
          {tx.category        && <Row label="Catégorie"    value={tx.category} />}
          {tx.description     && <Row label="Description"  value={tx.description} />}
          <Row label="Référence"   value={tx.reference ?? '—'} />
          <Row label="Date" value={new Date(tx.transacted_at).toLocaleDateString('fr-FR', {
            year: 'numeric', month: 'long', day: 'numeric',
          })} />
          {tx.submitted_by   && <Row label="Soumis par"  value={tx.submitted_by.full_name} />}
          {tx.approved_by    && <Row label="Approuvé par" value={tx.approved_by.full_name} color={C.success} />}
          {tx.rejection_reason && <Row label="Motif rejet" value={tx.rejection_reason} color={C.danger} />}
        </View>

        {/* Boutons d'approbation (admin + pending) */}
        {isPending && (
          <View style={s.approvalSection}>
            <View style={[s.approvalInfo, { backgroundColor: C.warning + '12', borderColor: C.warning + '35' }]}>
              <Ionicons name="time-outline" size={16} color={C.warning} />
              <ThemedText style={[s.approvalInfoText, { color: C.warning }]}>
                En attente de validation — appuie pour approuver ou rejeter.
              </ThemedText>
            </View>
            <View style={s.approvalBtns}>
              <TouchableOpacity
                style={[s.btn, { backgroundColor: C.danger + '18', borderWidth: 1, borderColor: C.danger + '40' }]}
                onPress={() => setShowReject(true)} activeOpacity={0.75}>
                <Ionicons name="close-circle-outline" size={18} color={C.danger} />
                <ThemedText style={{ color: C.danger, fontWeight: '700' }}>Rejeter</ThemedText>
              </TouchableOpacity>
              <TouchableOpacity
                style={[s.btn, { backgroundColor: C.success }]}
                onPress={handleApprove}
                disabled={approve.isPending} activeOpacity={0.8}>
                <Ionicons name="checkmark-circle-outline" size={18} color="#fff" />
                <ThemedText style={{ color: '#fff', fontWeight: '700' }}>
                  {approve.isPending ? '...' : 'Approuver'}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>

      <RejectModal
        visible={showReject}
        onClose={() => setShowReject(false)}
        onConfirm={handleReject}
        loading={reject.isPending}
      />
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1 },
  scroll: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.six },

  amountBlock: {
    borderRadius: 20, borderWidth: 1,
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.four,
    paddingBottom: Spacing.three,
    alignItems: 'center', gap: 8,
    overflow: 'visible',
  },
  amountIcon: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  amountValue: {
    fontSize: 38, fontWeight: '800', letterSpacing: -0.5,
    lineHeight: 46, // lineHeight explicite évite le clipping
    includeFontPadding: false,
  },
  amountCurrency: { fontSize: 17, fontWeight: '700', opacity: 0.85 },
  amountType: { fontSize: 13, fontWeight: '600', opacity: 0.7 },

  statusRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, borderRadius: 14, padding: 11, borderWidth: 1,
  },
  statusText: { fontWeight: '700', fontSize: 15 },

  card: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  row: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start',
    paddingHorizontal: Spacing.three, paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: { fontSize: 14, flex: 0.45 },
  rowValue: { fontSize: 14, fontWeight: '600', flex: 0.55, textAlign: 'right' },

  approvalSection: { gap: Spacing.two },
  approvalInfo: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    borderRadius: 14, padding: 12, borderWidth: 1,
  },
  approvalInfoText: { flex: 1, fontSize: 13, lineHeight: 19 },
  approvalBtns: { flexDirection: 'row', gap: 10 },
  btn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, borderRadius: 14, paddingVertical: 13,
  },

  // Reject modal
  rejectSheet: { flex: 1 },
  rejectHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1,
  },
  rejectTitle: { fontSize: 17, fontWeight: '700' },
  rejectBody: { padding: Spacing.four, gap: Spacing.three },
  textAreaWrap: { borderRadius: 14, borderWidth: 1, padding: Spacing.three, minHeight: 100 },
  textArea: { fontSize: 15, lineHeight: 22, minHeight: 80 },
  rejectBtns: { flexDirection: 'row', gap: 10 },
});
