import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  ActivityIndicator,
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
import { ModalView } from '@/components/modal-view';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useAccounts } from '@/hooks/use-accounts';
import { useColors } from '@/hooks/use-colors';
import { useOrganisations } from '@/hooks/use-organisations';
import { useTranslation } from '@/lib/i18n';
import { api, getErrorMessage } from '@/lib/api';
import { Account, AccountType } from '@/lib/types';
import { useOrgStore } from '@/store/organisation.store';

// â”€â”€â”€ Constants â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const ACCOUNT_TYPES: { value: AccountType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'bank',         label: 'Banque',        icon: 'business-outline' },
  { value: 'mobile_money', label: 'Mobile Money',  icon: 'phone-portrait-outline' },
  { value: 'cash',         label: 'Caisse',        icon: 'cash-outline' },
];

const CURRENCIES = ['XOF', 'XAF', 'EUR', 'USD', 'GBP'];

const ACCOUNT_COLORS = ['#B5F23D', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6', '#14B8A6'];

// â”€â”€â”€ Account item â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function AccountItem({ account }: { account: Account }) {
  const C     = useColors();
  const color = account.color ?? C.accent;
  const typeInfo = ACCOUNT_TYPES.find((t) => t.value === account.type);

  return (
    <View style={[s.accountItem, { backgroundColor: C.surface, borderColor: C.border, borderLeftColor: color }]}>
      <View style={[s.accountItemIcon, { backgroundColor: color + '20' }]}>
        <Ionicons name={typeInfo?.icon ?? 'wallet-outline'} size={20} color={color} />
      </View>
      <View style={s.accountItemInfo}>
        <ThemedText type="smallBold" style={{ color: C.text }} numberOfLines={1}>{account.name}</ThemedText>
        <ThemedText type="small" style={{ color: C.textSecondary }}>{typeInfo?.label} · {account.currency}</ThemedText>
      </View>
      <View style={s.accountItemRight}>
        <ThemedText type="smallBold" style={{ color: C.text }}>
          {(account.balance / 100).toLocaleString('fr-FR')} {account.currency}
        </ThemedText>
        <View style={[s.statusBadge, { backgroundColor: account.is_active ? C.success + '20' : C.danger + '20' }]}>
          <ThemedText style={[s.statusText, { color: account.is_active ? C.success : C.danger }]}>
            {account.is_active ? 'Actif' : 'Inactif'}
          </ThemedText>
        </View>
      </View>
    </View>
  );
}

// â”€â”€â”€ Create account modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function CreateAccountModal({
  visible, organisationId, onClose,
}: { visible: boolean; organisationId: string; onClose: () => void }) {
  const C = useColors();
  const queryClient = useQueryClient();
  const [name, setName]                 = useState('');
  const [type, setType]                 = useState<AccountType>('bank');
  const [currency, setCurrency]         = useState('XOF');
  const [initialBalance, setInitialBalance] = useState('');
  const [color, setColor]               = useState(ACCOUNT_COLORS[0]);

  const mutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post(`/v1/organisations/${organisationId}/accounts`, {
        name, type, currency,
        initial_balance: Math.round(parseFloat(initialBalance || '0') * 100),
        color, is_active: true,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts', organisationId] });
      onClose();
      setName(''); setInitialBalance('');
    },
    onError: (e) => Alert.alert('Erreur', getErrorMessage(e)),
  });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView withKeyboard>
          {/* Header */}
          <View style={[s.modalHeader, { borderBottomColor: C.border }]}>
            <ThemedText type="smallBold" style={{ color: C.text }}>Nouveau compte</ThemedText>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="chevron-back" size={24} color={C.accent} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <AuthInput label="Nom du compte" placeholder="Ex: Compte courant BCI" value={name} onChangeText={setName} />

            {/* Type */}
            <View style={s.fieldGroup}>
              <ThemedText type="small" style={{ color: C.textSecondary }}>Type de compte</ThemedText>
              <View style={s.typeRow}>
                {ACCOUNT_TYPES.map((t) => (
                  <TouchableOpacity key={t.value}
                    style={[s.typeChip, { backgroundColor: C.surface, borderColor: type === t.value ? C.accent : C.border }]}
                    onPress={() => setType(t.value)}>
                    <Ionicons name={t.icon} size={18} color={type === t.value ? C.accent : C.textSecondary} />
                    <ThemedText type="small" style={{ color: type === t.value ? C.accent : C.textSecondary }}>{t.label}</ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Currency */}
            <View style={s.fieldGroup}>
              <ThemedText type="small" style={{ color: C.textSecondary }}>Devise</ThemedText>
              <View style={s.currencyRow}>
                {CURRENCIES.map((c) => (
                  <TouchableOpacity key={c}
                    style={[s.currencyChip, { backgroundColor: C.surface, borderColor: currency === c ? C.accent : C.border }]}
                    onPress={() => setCurrency(c)}>
                    <ThemedText type="small" style={{ color: currency === c ? C.accent : C.textSecondary }}>{c}</ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <AuthInput label="Solde initial" placeholder="0" value={initialBalance}
              onChangeText={setInitialBalance} keyboardType="decimal-pad" />

            {/* Color */}
            <View style={s.fieldGroup}>
              <ThemedText type="small" style={{ color: C.textSecondary }}>Couleur</ThemedText>
              <View style={s.colorRow}>
                {ACCOUNT_COLORS.map((c) => (
                  <TouchableOpacity key={c}
                    style={[s.colorDot, { backgroundColor: c }, color === c && { borderWidth: 3, borderColor: C.text }]}
                    onPress={() => setColor(c)} />
                ))}
              </View>
            </View>

            <AuthButton title="Créer le compte" onPress={() => mutation.mutate()} loading={mutation.isPending} />
          </ScrollView>
      </ModalView>
    </Modal>
  );
}

// â”€â”€â”€ Screen â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function AccountsScreen() {
  const C = useColors();
  const t = useTranslation();
  const [showCreate, setShowCreate] = useState(false);

  const { data: orgs = [], isLoading: orgsLoading } = useOrganisations();
  const { selectedOrgId } = useOrgStore();
  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];

  const { data: accounts = [], isLoading: accountsLoading } = useAccounts(currentOrg?.id);
  const isLoading = orgsLoading || accountsLoading;

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.background }]} edges={['top', 'left', 'right']}>
      {/* Top bar */}
      <View style={[s.topBar, { borderBottomColor: C.border }]}>
        <View>
          <ThemedText style={[s.screenTitle, { color: C.text }]}>{t('accounts')}</ThemedText>
          {currentOrg && (
            <ThemedText type="small" style={{ color: C.textSecondary }}>{currentOrg.name}</ThemedText>
          )}
        </View>
        {currentOrg && (
          <TouchableOpacity style={[s.addBtn, { backgroundColor: C.accent }]} onPress={() => setShowCreate(true)}>
            <Ionicons name="add" size={18} color={C.accentFg} />
            <ThemedText style={[s.addBtnText, { color: C.accentFg }]}>Nouveau</ThemedText>
          </TouchableOpacity>
        )}
      </View>

      {/* Content */}
      {isLoading ? (
        <View style={s.skeletonList}>
          {[1, 2, 3].map((i) => (
            <View key={i} style={[s.skeletonRow, { backgroundColor: C.surface, borderColor: C.border }]}>
              <Skeleton width={44} height={44} borderRadius={13} />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width={140} height={13} />
                <Skeleton width={90} height={11} />
              </View>
              <View style={{ gap: 6, alignItems: 'flex-end' }}>
                <Skeleton width={80} height={13} />
                <Skeleton width={40} height={10} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[s.list, { paddingBottom: Spacing.five }]}
          showsVerticalScrollIndicator={false}>
          {accounts.length === 0 && (
            <View style={[s.emptyState, { backgroundColor: C.surface, borderColor: C.border }]}>
              <View style={[s.emptyIcon, { backgroundColor: C.accent + '15' }]}>
                <Ionicons name="wallet-outline" size={36} color={C.accent} />
              </View>
              <ThemedText type="smallBold" style={{ color: C.text }}>Aucun compte</ThemedText>
              <ThemedText type="small" style={{ color: C.textSecondary, textAlign: 'center' }}>
                Créez votre premier compte pour commencer à suivre vos finances.
              </ThemedText>
            </View>
          )}
          {accounts.map((acc) => <AccountItem key={acc.id} account={acc} />)}
        </ScrollView>
      )}

      {currentOrg && (
        <CreateAccountModal visible={showCreate} organisationId={currentOrg.id} onClose={() => setShowCreate(false)} />
      )}
    </SafeAreaView>
  );
}

// â”€â”€â”€ Static layout styles â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const s = StyleSheet.create({
  container: { flex: 1 },
  topBar: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.four, paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  screenTitle: { fontSize: 26, fontWeight: '700' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: 12 },
  addBtnText: { fontWeight: '700', fontSize: 14 },

  skeletonList: { padding: Spacing.four, gap: Spacing.two },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: Spacing.three, borderWidth: 1 },

  list: { paddingHorizontal: Spacing.four, gap: Spacing.two, paddingTop: Spacing.two },
  accountItem: {
    borderRadius: 16, padding: Spacing.three,
    flexDirection: 'row', alignItems: 'center',
    borderLeftWidth: 3, borderWidth: 1, gap: Spacing.two,
  },
  accountItemIcon: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  accountItemInfo: { flex: 1, gap: 3 },
  accountItemRight: { alignItems: 'flex-end', gap: 4 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  statusText: { fontSize: 10, fontWeight: '600' },

  emptyState: { borderRadius: 20, padding: Spacing.five, alignItems: 'center', gap: Spacing.two, borderWidth: 1, marginTop: Spacing.three },
  emptyIcon: { width: 72, height: 72, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },

  // Modal
  modal: { flex: 1 },
  modalHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: Spacing.four, borderBottomWidth: 1,
  },
  modalBody: { padding: Spacing.four, gap: Spacing.three },
  fieldGroup: { gap: 8 },
  typeRow: { flexDirection: 'row', gap: Spacing.two },
  typeChip: { flex: 1, borderRadius: 12, paddingVertical: Spacing.two, paddingHorizontal: Spacing.two, alignItems: 'center', gap: 4, borderWidth: 1 },
  currencyRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  currencyChip: { borderRadius: 10, paddingVertical: 6, paddingHorizontal: 14, borderWidth: 1 },
  colorRow: { flexDirection: 'row', gap: 12 },
  colorDot: { width: 32, height: 32, borderRadius: 16 },
});

