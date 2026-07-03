import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ModalView } from '@/components/modal-view';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

// Catégories partagées avec les budgets
export const TRANSACTION_CATEGORIES = [
  'Alimentation', 'Transport', 'Santé', 'Éducation',
  'Logement', 'Loisirs', 'Services', 'Salaires',
  'Investissement', 'Remboursement', 'Autre',
];
import { useColors } from '@/hooks/use-colors';
import { useTranslation } from '@/lib/i18n';
import { api, getErrorMessage } from '@/lib/api';
import { useSubmitTransaction } from '@/hooks/use-transactions';
import { useAppSettings } from '@/hooks/use-app-settings';
import { useProjects } from '@/hooks/use-projects';
import { Account, TransactionType } from '@/lib/types';

type TxType = TransactionType;

const TX_TYPES: { value: TxType; icon: keyof typeof Ionicons.glyphMap; colorKey: 'success' | 'danger' | 'accent' }[] = [
  { value: 'income',   icon: 'arrow-down-circle-outline', colorKey: 'success' },
  { value: 'expense',  icon: 'arrow-up-circle-outline',   colorKey: 'danger' },
  { value: 'transfer', icon: 'swap-horizontal-outline',   colorKey: 'accent' },
];

const TX_LABEL: Record<TxType, string> = {
  income:   'Revenu',
  expense:  'Dépense',
  transfer: 'Transfert',
};

interface Props {
  visible: boolean;
  onClose: () => void;
  organisationId: string;
  accounts: Account[];
  defaultType?: TxType;
  defaultProjectId?: string;
}

export function AddTransactionModal({ visible, onClose, organisationId, accounts, defaultType = 'income', defaultProjectId }: Props) {
  const C = useColors();
  const t = useTranslation();
  const submit = useSubmitTransaction(organisationId);
  const { data: settings } = useAppSettings();
  const { data: projects = [] } = useProjects(organisationId);
  const CATEGORIES = settings?.transaction_categories ?? TRANSACTION_CATEGORIES;
  const CURRENCIES  = settings?.currencies.map((c) => c.code) ?? ['XOF', 'XAF', 'EUR', 'USD'];

  const [type, setType]           = useState<TxType>(defaultType);
  const [amount, setAmount]       = useState('');
  const [accountId, setAccountId] = useState(accounts[0]?.id ?? '');
  const [toAccountId, setToAccId] = useState('');
  const [projectId, setProjectId] = useState<string | undefined>(defaultProjectId);
  const [category, setCategory]   = useState('');
  const [description, setDesc]    = useState('');
  const [scanning, setScanning]   = useState(false);

  const activeProjects = projects.filter((p) => !p.is_completed);

  const activeAccounts = accounts.filter((a) => a.is_active);
  const selectedAccount = activeAccounts.find((a) => a.id === accountId);

  async function handleScan() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      // Essayer la caméra
      const camPerm = await ImagePicker.requestCameraPermissionsAsync();
      if (!camPerm.granted) {
        Alert.alert('Permission requise', "Autorisez l'accès à la caméra ou aux photos.");
        return;
      }
    }

    // Proposer caméra ou galerie
    Alert.alert('Scanner un reçu', 'Choisissez la source', [
      {
        text: 'Caméra',
        onPress: async () => {
          const result = await ImagePicker.launchCameraAsync({
            quality: 0.7, base64: true, allowsEditing: true,
          });
          if (!result.canceled && result.assets[0]) {
            await processOcrImage(result.assets[0]);
          }
        },
      },
      {
        text: 'Galerie',
        onPress: async () => {
          const result = await ImagePicker.launchImageLibraryAsync({
            quality: 0.7, base64: true, allowsEditing: true,
          });
          if (!result.canceled && result.assets[0]) {
            await processOcrImage(result.assets[0]);
          }
        },
      },
      { text: 'Annuler', style: 'cancel' },
    ]);
  }

  async function processOcrImage(asset: ImagePicker.ImagePickerAsset) {
    if (!asset.base64) {
      Alert.alert('Erreur', "Impossible de lire l'image.");
      return;
    }
    setScanning(true);
    try {
      const mime = asset.mimeType ?? 'image/jpeg';
      const base64 = `data:${mime};base64,${asset.base64}`;
      const { data } = await api.post('/v1/ocr/receipt', { image: base64 });

      // Pré-remplir le formulaire
      if (data.amount != null) setAmount(String(data.amount));
      if (data.category) setCategory(data.category);
      if (data.description) setDesc(data.description);
      if (data.merchant && !data.description) setDesc(data.merchant);

      Alert.alert(
        'Reçu analysé ✓',
        `Montant: ${data.amount ?? '?'} ${data.currency ?? ''}\nCommerçant: ${data.merchant ?? '?'}\nCatégorie: ${data.category ?? '?'}\n\nVérifiez et complétez si nécessaire.`,
      );
    } catch (e) {
      Alert.alert('OCR échoué', getErrorMessage(e));
    } finally {
      setScanning(false);
    }
  }

  async function handleSubmit() {
    if (!amount || parseFloat(amount) <= 0) {
      Alert.alert('Montant requis', 'Entrez un montant valide.');
      return;
    }
    if (!accountId) {
      Alert.alert('Compte requis', 'Sélectionnez un compte.');
      return;
    }
    if (type === 'transfer' && !toAccountId) {
      Alert.alert('Compte destination requis', 'Sélectionnez le compte de destination.');
      return;
    }

    try {
      await submit.mutateAsync({
        account_id:    accountId,
        to_account_id: type === 'transfer' ? toAccountId : undefined,
        project_id:    type !== 'transfer' ? projectId : undefined,
        type,
        amount:        Math.round(parseFloat(amount) * 100),
        currency:      selectedAccount?.currency ?? 'XOF',
        category:      category.trim() || undefined,
        description:   description.trim() || undefined,
      });
      onClose();
      setAmount(''); setCategory(''); setDesc(''); setProjectId(defaultProjectId);
    } catch (e) {
      Alert.alert(t('error'), getErrorMessage(e));
    }
  }

  function typeColor(typeValue: TxType): string {
    if (typeValue === 'income') return C.success;
    if (typeValue === 'expense') return C.danger;
    return C.accent;
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView withKeyboard>

          {/* Header */}
          <View style={[s.header, { borderBottomColor: C.border }]}>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="chevron-back" size={24} color={C.accent} />
            </TouchableOpacity>
            <ThemedText style={[s.title, { color: C.text }]}>Nouvelle transaction</ThemedText>
            {/* Bouton OCR */}
            <TouchableOpacity
              style={[s.scanBtn, { backgroundColor: C.accent + '18', borderColor: C.accent + '40' }]}
              onPress={handleScan} disabled={scanning} activeOpacity={0.75}>
              {scanning
                ? <ActivityIndicator size="small" color={C.accent} />
                : <Ionicons name="scan-outline" size={20} color={C.accent} />
              }
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

            {/* Type selector */}
            <View style={s.typeRow}>
              {TX_TYPES.map((tx) => {
                const color = typeColor(tx.value);
                const active = type === tx.value;
                return (
                  <TouchableOpacity key={tx.value} activeOpacity={0.75}
                    style={[s.typeChip, { backgroundColor: active ? color + '20' : C.surface, borderColor: active ? color : C.border }]}
                    onPress={() => setType(tx.value)}>
                    <Ionicons name={tx.icon} size={20} color={active ? color : C.textSecondary} />
                    <ThemedText style={[s.typeLabel, { color: active ? color : C.textSecondary }]}>
                      {TX_LABEL[tx.value]}
                    </ThemedText>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Amount */}
            <View style={[s.amountWrap, { backgroundColor: C.surface, borderColor: C.border }]}>
              <ThemedText style={[s.amountSymbol, { color: typeColor(type) }]}>
                {type === 'income' ? '+' : type === 'expense' ? 'âˆ’' : 'â†”'}
              </ThemedText>
              <TextInput
                style={[s.amountInput, { color: C.text }]}
                placeholder="0"
                placeholderTextColor={C.textTertiary}
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                selectionColor={C.accent}
              />
              <ThemedText style={[s.currency, { color: C.textSecondary }]}>
                {selectedAccount?.currency ?? 'XOF'}
              </ThemedText>
            </View>

            {/* Source account */}
            <View style={s.fieldGroup}>
              <ThemedText type="small" style={{ color: C.textSecondary }}>
                {type === 'transfer' ? 'Compte source' : 'Compte'}
              </ThemedText>
              <View style={s.accountList}>
                {activeAccounts.map((acc) => (
                  <TouchableOpacity key={acc.id} activeOpacity={0.75}
                    style={[s.accountChip, { backgroundColor: C.surface, borderColor: accountId === acc.id ? (acc.color ?? C.accent) : C.border }]}
                    onPress={() => setAccountId(acc.id)}>
                    <ThemedText type="small" style={{ color: accountId === acc.id ? (acc.color ?? C.accent) : C.textSecondary }}>
                      {acc.name}
                    </ThemedText>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Projet (income / expense seulement) */}
            {type !== 'transfer' && activeProjects.length > 0 && (
              <View style={s.fieldGroup}>
                <ThemedText type="small" style={{ color: C.textSecondary }}>Projet (optionnel)</ThemedText>
                <View style={s.accountList}>
                  {activeProjects.map((p) => {
                    const col = p.color ?? C.accent;
                    const active = projectId === p.id;
                    return (
                      <TouchableOpacity key={p.id} activeOpacity={0.75}
                        style={[s.accountChip, { borderColor: active ? col : C.border, backgroundColor: active ? col + '18' : C.surface }]}
                        onPress={() => setProjectId(active ? undefined : p.id)}>
                        <Ionicons name={p.icon as any} size={12} color={active ? col : C.textSecondary} />
                        <ThemedText type="small" style={{ color: active ? col : C.textSecondary }}>{p.name}</ThemedText>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {/* Destination (transfer only) */}
            {type === 'transfer' && (
              <View style={s.fieldGroup}>
                <ThemedText type="small" style={{ color: C.textSecondary }}>Compte destination</ThemedText>
                <View style={s.accountList}>
                  {activeAccounts.filter((a) => a.id !== accountId).map((acc) => (
                    <TouchableOpacity key={acc.id} activeOpacity={0.75}
                      style={[s.accountChip, { backgroundColor: C.surface, borderColor: toAccountId === acc.id ? (acc.color ?? C.accent) : C.border }]}
                      onPress={() => setToAccId(acc.id)}>
                      <ThemedText type="small" style={{ color: toAccountId === acc.id ? (acc.color ?? C.accent) : C.textSecondary }}>
                        {acc.name}
                      </ThemedText>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* Catégorie — chips synchronisés avec les budgets */}
            <View style={s.categoryGroup}>
              <ThemedText type="small" style={{ color: C.textSecondary }}>Catégorie (optionnel)</ThemedText>
              <View style={s.categoryChips}>
                {TRANSACTION_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <TouchableOpacity
                      key={cat}
                      activeOpacity={0.75}
                      style={[
                        s.categoryChip,
                        {
                          backgroundColor: active ? typeColor(type) + '18' : C.surface,
                          borderColor: active ? typeColor(type) : C.border,
                        },
                      ]}
                      onPress={() => setCategory(active ? '' : cat)}>
                      <ThemedText
                        style={{
                          fontSize: 12,
                          fontWeight: active ? '700' : '500',
                          color: active ? typeColor(type) : C.textSecondary,
                        }}>
                        {cat}
                      </ThemedText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <AuthInput label="Description (optionnel)" placeholder="Note sur la transaction..." value={description} onChangeText={setDesc} multiline />

            <AuthButton title="Enregistrer" onPress={handleSubmit} loading={submit.isPending} />

            {/* Info approbation */}
            <View style={[s.infoBanner, { backgroundColor: C.warning + '15', borderColor: C.warning + '40' }]}>
              <Ionicons name="information-circle-outline" size={16} color={C.warning} />
              <ThemedText type="small" style={{ color: C.warning, flex: 1, lineHeight: 18 }}>
                Selon vos permissions, la transaction peut nécessiter une approbation avant d'être appliquée.
              </ThemedText>
            </View>
          </ScrollView>
      </ModalView>
    </Modal>
  );
}

const s = StyleSheet.create({
  sheet: { flex: 1 },
  scanBtn: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.four, paddingVertical: Spacing.three,
    borderBottomWidth: 1,
  },
  title: { fontSize: 17, fontWeight: '700' },
  body: { paddingHorizontal: Spacing.four, paddingTop: Spacing.three, gap: Spacing.three, paddingBottom: Spacing.five },

  typeRow: { flexDirection: 'row', gap: Spacing.two },
  typeChip: { flex: 1, borderRadius: 14, padding: 12, alignItems: 'center', gap: 4, borderWidth: 1 },
  typeLabel: { fontSize: 12, fontWeight: '600' },

  amountWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 16, borderWidth: 1,
    paddingHorizontal: Spacing.three, paddingVertical: 4,
  },
  amountSymbol: { fontSize: 28, fontWeight: '700', width: 30, textAlign: 'center' },
  amountInput: { flex: 1, fontSize: 28, fontWeight: '700', paddingVertical: Spacing.two },
  currency: { fontSize: 15, fontWeight: '600' },

  fieldGroup: { gap: 8 },
  accountList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  accountChip: { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },

  infoBanner: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    borderRadius: 12, padding: Spacing.two, borderWidth: 1,
  },

  // Category chips
  categoryGroup: { gap: 8 },
  categoryChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  categoryChip: {
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 7,
    borderWidth: 1,
  },
});

