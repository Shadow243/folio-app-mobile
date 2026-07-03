import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Alert, Modal, RefreshControl, ScrollView, StyleSheet,
  TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ModalView } from '@/components/modal-view';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useAccounts, useBalancesByCurrency } from '@/hooks/use-accounts';
import { useOrganisations } from '@/hooks/use-organisations';
import { api, getErrorMessage } from '@/lib/api';
import { Account, AccountType } from '@/lib/types';
import { useOrgStore } from '@/store/organisation.store';

// ─── Types & constants ────────────────────────────────────────────────────────

const ACCOUNT_TYPES: { value: AccountType; label: string; icon: keyof typeof Ionicons.glyphMap; group: string }[] = [
  { value: 'bank',         label: 'Banque',       icon: 'business-outline',       group: 'Bancaire' },
  { value: 'mobile_money', label: 'Mobile Money', icon: 'phone-portrait-outline', group: 'Mobile' },
  { value: 'cash',         label: 'Caisse',       icon: 'cash-outline',           group: 'Espèces' },
];
const CURRENCIES    = ['XOF', 'XAF', 'EUR', 'USD', 'GBP'];
const ACCT_COLORS   = ['#B5F23D', '#3B82F6', '#F59E0B', '#EF4444', '#8B5CF6', '#14B8A6'];

function fmt(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000)     return `${(v / 1_000).toFixed(0)}k`;
  return v.toLocaleString('fr-FR');
}

// ─── Net Worth Hero ───────────────────────────────────────────────────────────

function NetWorthHero({ accounts, loading }: { accounts: Account[]; loading: boolean }) {
  const C        = useColors();
  const balances = useBalancesByCurrency(accounts);

  return (
    <View style={[hero.card, { backgroundColor: C.accent }]}>
      <View style={hero.top}>
        <View style={{ flex: 1 }}>
          <ThemedText style={[hero.label, { color: C.accentFg + 'BB' }]}>Patrimoine total</ThemedText>
          {loading
            ? <Skeleton width={140} height={34} style={{ marginTop: 6 }} />
            : balances.length === 0
            ? <ThemedText style={[hero.amount, { color: C.accentFg }]}>—</ThemedText>
            : balances.map((b, i) => (
                <View key={b.currency} style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <ThemedText style={[i === 0 ? hero.amount : hero.amountSm, { color: C.accentFg }]}>
                    {fmt(b.total / 100)}
                  </ThemedText>
                  <ThemedText style={[hero.currency, { color: C.accentFg + 'AA' }]}> {b.currency}</ThemedText>
                </View>
              ))
          }
        </View>
        <View style={[hero.badge, { backgroundColor: C.accentFg + '20' }]}>
          <Ionicons name="wallet-outline" size={22} color={C.accentFg} />
        </View>
      </View>

      <View style={[hero.divider, { backgroundColor: C.accentFg + '30' }]} />

      <View style={hero.stats}>
        {[
          { label: 'Actifs',   value: accounts.filter((a) => a.is_active).length },
          { label: 'Total',    value: accounts.length },
          { label: 'Devises',  value: balances.length },
        ].map((item, i, arr) => (
          <View key={item.label} style={{ flexDirection: 'row', alignItems: 'center', flex: 1, justifyContent: 'center' }}>
            <View style={{ alignItems: 'center' }}>
              <ThemedText style={[hero.statNum, { color: C.accentFg }]}>{item.value}</ThemedText>
              <ThemedText style={[hero.statLabel, { color: C.accentFg + 'BB' }]}>{item.label}</ThemedText>
            </View>
            {i < arr.length - 1 && <View style={[hero.vDiv, { backgroundColor: C.accentFg + '30' }]} />}
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Account card (Portfolio style) ──────────────────────────────────────────

function AccountCard({ account }: { account: Account }) {
  const C     = useColors();
  const color = account.color ?? '#B5F23D';
  const type  = ACCOUNT_TYPES.find((t) => t.value === account.type);
  const inc   = account.income_this_month  ?? 0;
  const exp   = account.expenses_this_month ?? 0;
  const net   = inc - exp;

  return (
    <View style={[s.card, { backgroundColor: C.surface, borderColor: C.border }]}>
      <View style={[s.cardStripe, { backgroundColor: color }]} />
      <View style={s.cardBody}>
        {/* Row 1: icon + name + status */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={[s.cardIcon, { backgroundColor: color + '22' }]}>
            <Ionicons name={type?.icon ?? 'wallet-outline'} size={18} color={color} />
          </View>
          <View style={{ flex: 1 }}>
            <ThemedText style={{ color: C.text, fontWeight: '700', fontSize: 15 }} numberOfLines={1}>
              {account.name}
            </ThemedText>
            <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
              {type?.label} · {account.currency}
            </ThemedText>
          </View>
          <View style={[s.statusPill, { backgroundColor: account.is_active ? '#22C55E18' : '#FF4D4D18' }]}>
            <View style={[s.statusDot, { backgroundColor: account.is_active ? '#22C55E' : '#FF4D4D' }]} />
            <ThemedText style={{ fontSize: 10, color: account.is_active ? '#22C55E' : '#FF4D4D', fontWeight: '600' }}>
              {account.is_active ? 'Actif' : 'Inactif'}
            </ThemedText>
          </View>
        </View>

        {/* Balance */}
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <ThemedText style={[s.cardBalance, { color: C.text }]}>{fmt(account.balance / 100)}</ThemedText>
          <ThemedText style={{ fontSize: 14, color: C.textSecondary, fontWeight: '600' }}>{account.currency}</ThemedText>
        </View>

        {/* Mini stats du mois */}
        <View style={[s.cardStats, { backgroundColor: C.surfaceAlt, borderColor: C.border }]}>
          <View style={s.cardStat}>
            <Ionicons name="trending-up-outline" size={13} color="#22C55E" />
            <ThemedText style={{ fontSize: 12, color: '#22C55E', fontWeight: '600' }}>+{fmt(inc / 100)}</ThemedText>
          </View>
          <View style={[s.cardStatDiv, { backgroundColor: C.border }]} />
          <View style={s.cardStat}>
            <Ionicons name="trending-down-outline" size={13} color="#FF4D4D" />
            <ThemedText style={{ fontSize: 12, color: '#FF4D4D', fontWeight: '600' }}>-{fmt(exp / 100)}</ThemedText>
          </View>
          <View style={[s.cardStatDiv, { backgroundColor: C.border }]} />
          <View style={s.cardStat}>
            <Ionicons name="swap-horizontal-outline" size={13} color={net >= 0 ? '#22C55E' : '#FF4D4D'} />
            <ThemedText style={{ fontSize: 12, color: net >= 0 ? '#22C55E' : '#FF4D4D', fontWeight: '600' }}>
              {net >= 0 ? '+' : ''}{fmt(net / 100)}
            </ThemedText>
          </View>
        </View>
      </View>
    </View>
  );
}

// ─── Group ────────────────────────────────────────────────────────────────────

function AccountGroup({ type, accounts }: { type: typeof ACCOUNT_TYPES[0]; accounts: Account[] }) {
  const C = useColors();
  if (accounts.length === 0) return null;
  const total    = accounts.reduce((sum, a) => sum + a.balance, 0);
  const currency = accounts[0]?.currency ?? '';

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: Spacing.four }}>
        <View style={[s.groupIcon, { backgroundColor: C.surface, borderColor: C.border }]}>
          <Ionicons name={type.icon} size={14} color={C.textSecondary} />
        </View>
        <ThemedText style={{ flex: 1, fontSize: 11, fontWeight: '700', color: C.textSecondary, letterSpacing: 0.8 }}>
          {type.group.toUpperCase()}
        </ThemedText>
        <ThemedText style={{ fontSize: 13, fontWeight: '700', color: C.text }}>
          {fmt(total / 100)} {currency}
        </ThemedText>
      </View>
      <View style={{ gap: 10, paddingHorizontal: Spacing.four }}>
        {accounts.map((a) => <AccountCard key={a.id} account={a} />)}
      </View>
    </View>
  );
}

// ─── Create modal ─────────────────────────────────────────────────────────────

function CreateAccountModal({ visible, organisationId, onClose }: {
  visible: boolean; organisationId: string; onClose: () => void;
}) {
  const C  = useColors();
  const qc = useQueryClient();
  const [name, setName]     = useState('');
  const [type, setType]     = useState<AccountType>('bank');
  const [currency, setCurr] = useState('XOF');
  const [initial, setInit]  = useState('');
  const [color, setColor]   = useState(ACCT_COLORS[0]);

  const mut = useMutation({
    mutationFn: async () => {
      const { data } = await api.post(`/v1/organisations/${organisationId}/accounts`, {
        name, type, currency, color, is_active: true,
        initial_balance: Math.round(parseFloat(initial || '0') * 100),
      });
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['accounts', organisationId] });
      onClose(); setName(''); setInit('');
    },
    onError: (e) => Alert.alert('Erreur', getErrorMessage(e)),
  });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView withKeyboard>
        <View style={[s.mHead, { borderBottomColor: C.border }]}>
          <TouchableOpacity onPress={onClose}><Ionicons name="chevron-back" size={24} color={C.accent} /></TouchableOpacity>
          <ThemedText style={{ fontSize: 17, fontWeight: '700', color: C.text }}>Nouveau compte</ThemedText>
          <View style={{ width: 24 }} />
        </View>
        <ScrollView contentContainerStyle={s.mBody} keyboardShouldPersistTaps="handled">
          <AuthInput label="Nom" placeholder="Ex: BCI Courant" value={name} onChangeText={setName} />

          <View style={s.field}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Type</ThemedText>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {ACCOUNT_TYPES.map((t) => (
                <TouchableOpacity key={t.value} activeOpacity={0.75} style={{ flex: 1 }}
                  onPress={() => setType(t.value)}>
                  <View style={[s.typeChip, { borderColor: type === t.value ? C.accent : C.border, backgroundColor: type === t.value ? C.accent + '12' : C.surface }]}>
                    <Ionicons name={t.icon} size={16} color={type === t.value ? C.accent : C.textSecondary} />
                    <ThemedText style={{ fontSize: 11, color: type === t.value ? C.accent : C.textSecondary, fontWeight: '600' }}>{t.label}</ThemedText>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={s.field}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Devise</ThemedText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {CURRENCIES.map((c) => (
                <TouchableOpacity key={c} activeOpacity={0.75}
                  style={[s.chip, { borderColor: currency === c ? C.accent : C.border, backgroundColor: C.surface }]}
                  onPress={() => setCurr(c)}>
                  <ThemedText type="small" style={{ color: currency === c ? C.accent : C.textSecondary }}>{c}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <AuthInput label="Solde initial" placeholder="0" value={initial} onChangeText={setInit} keyboardType="decimal-pad" />

          <View style={s.field}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Couleur</ThemedText>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {ACCT_COLORS.map((c) => (
                <TouchableOpacity key={c} activeOpacity={0.75}
                  style={[{ width: 30, height: 30, borderRadius: 15, backgroundColor: c }, color === c && { borderWidth: 3, borderColor: C.text }]}
                  onPress={() => setColor(c)} />
              ))}
            </View>
          </View>

          <AuthButton title="Créer le compte" onPress={() => mut.mutate()} loading={mut.isPending} />
        </ScrollView>
      </ModalView>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function AccountsScreen() {
  const C  = useColors();
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { data: orgs = [] }     = useOrganisations();
  const { selectedOrgId }       = useOrgStore();
  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];
  const { data: accounts = [], isLoading } = useAccounts(currentOrg?.id);

  const grouped = ACCOUNT_TYPES.map((type) => ({
    type, accounts: accounts.filter((a) => a.type === type.value),
  }));

  async function onRefresh() {
    setRefreshing(true);
    await qc.invalidateQueries({ queryKey: ['accounts', currentOrg?.id] });
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={[{ flex: 1, backgroundColor: C.background }]} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={{ gap: Spacing.four, paddingBottom: Spacing.six }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} colors={[C.accent]} />}>

        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.four, paddingTop: Spacing.two }}>
          <ThemedText style={{ fontSize: 28, fontWeight: '800', color: C.text, letterSpacing: -0.5 }}>Mes Comptes</ThemedText>
          {currentOrg && (
            <TouchableOpacity style={[{ width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.accent }]} onPress={() => setShowCreate(true)}>
              <Ionicons name="add" size={20} color={C.accentFg} />
            </TouchableOpacity>
          )}
        </View>

        {/* Net Worth */}
        <View style={{ paddingHorizontal: Spacing.four }}>
          <NetWorthHero accounts={accounts} loading={isLoading} />
        </View>

        {/* Skeleton */}
        {isLoading && (
          <View style={{ paddingHorizontal: Spacing.four, gap: 12 }}>
            {[1, 2].map((i) => (
              <View key={i} style={[s.card, { backgroundColor: C.surface, borderColor: C.border, overflow: 'hidden' }]}>
                <View style={{ height: 4, backgroundColor: C.border }} />
                <View style={{ padding: 14, gap: 10 }}>
                  <Skeleton width="55%" height={14} />
                  <Skeleton width="40%" height={26} />
                  <Skeleton width="100%" height={32} borderRadius={10} />
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Empty */}
        {!isLoading && accounts.length === 0 && (
          <View style={{ margin: Spacing.four, borderRadius: 20, padding: Spacing.five, alignItems: 'center', gap: Spacing.two, borderWidth: 1, backgroundColor: C.surface, borderColor: C.border }}>
            <View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: C.accent + '15', alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}>
              <Ionicons name="wallet-outline" size={34} color={C.accent} />
            </View>
            <ThemedText type="smallBold" style={{ color: C.text }}>Aucun compte</ThemedText>
            <ThemedText type="small" style={{ color: C.textSecondary, textAlign: 'center' }}>Ajoutez vos comptes pour suivre votre patrimoine.</ThemedText>
          </View>
        )}

        {/* Grouped */}
        {!isLoading && grouped.map(({ type, accounts: accs }) => (
          <AccountGroup key={type.value} type={type} accounts={accs} />
        ))}
      </ScrollView>

      {currentOrg && (
        <CreateAccountModal visible={showCreate} organisationId={currentOrg.id} onClose={() => setShowCreate(false)} />
      )}
    </SafeAreaView>
  );
}

// ─── Hero styles ──────────────────────────────────────────────────────────────
const hero = StyleSheet.create({
  card:    { borderRadius: 24, padding: Spacing.four, gap: Spacing.three },
  top:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  label:   { fontSize: 13, fontWeight: '500' },
  amount:  { fontSize: 34, fontWeight: '800', letterSpacing: -1, lineHeight: 40, includeFontPadding: false },
  amountSm:{ fontSize: 20, fontWeight: '700' },
  currency:{ fontSize: 16, fontWeight: '600' },
  badge:   { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1 },
  stats:   { flexDirection: 'row' },
  statNum: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  statLabel:{ fontSize: 11, textAlign: 'center' },
  vDiv:    { width: 1, height: 30, marginHorizontal: Spacing.three },
});

// ─── Screen styles ────────────────────────────────────────────────────────────
const s = StyleSheet.create({
  card:        { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  cardStripe:  { height: 4 },
  cardBody:    { padding: 14, gap: 10 },
  cardIcon:    { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  statusPill:  { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  statusDot:   { width: 6, height: 6, borderRadius: 3 },
  cardBalance: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5, lineHeight: 32, includeFontPadding: false },
  cardStats:   { flexDirection: 'row', alignItems: 'center', borderRadius: 12, padding: 10, borderWidth: 1 },
  cardStat:    { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  cardStatDiv: { width: 1, height: 18, marginHorizontal: 4 },
  groupIcon:   { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  mHead:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1 },
  mBody:       { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five },
  field:       { gap: 8 },
  typeChip:    { borderRadius: 12, padding: 10, alignItems: 'center', gap: 4, borderWidth: 1 },
  chip:        { borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
});
