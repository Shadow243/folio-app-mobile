import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Dimensions,
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AddTransactionModal } from '@/components/add-transaction-modal';
import { NotificationsBell } from '@/components/notifications-bell';
import { OrgSwitcher } from '@/components/org-switcher';
import { CardSkeleton, Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Spacing } from '@/constants/theme';
import { useAccounts } from '@/hooks/use-accounts';
import { useColors } from '@/hooks/use-colors';
import { useOrganisations } from '@/hooks/use-organisations';
import { usePendingTransactions, useTransactions } from '@/hooks/use-transactions';
import { useTranslation } from '@/lib/i18n';
import { Account, AccountType, OrganisationType, Transaction, TransactionType } from '@/lib/types';
import { useAuthStore } from '@/store/auth.store';
import { useOrgStore } from '@/store/organisation.store';
import { useTransactionStore } from '@/store/transaction.store';

// ─── Constants ────────────────────────────────────────────────────────────────

const SCREEN_W = Dimensions.get('window').width;
const H_PAD    = Spacing.four;
const PEEK     = 28;
const GAP      = 12;
const CARD_W   = SCREEN_W - H_PAD - PEEK;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(centimes: number): string {
  const n = centimes / 100;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000)     return `${(n / 1_000).toFixed(0)} k`;
  return n.toLocaleString('fr-FR');
}

const ACCT_ICON: Record<AccountType, keyof typeof Ionicons.glyphMap> = {
  bank:         'business-outline',
  mobile_money: 'phone-portrait-outline',
  cash:         'cash-outline',
};

const ORG_ICON: Record<OrganisationType, keyof typeof Ionicons.glyphMap> = {
  family:      'home-outline',
  business:    'business-outline',
  association: 'people-outline',
};

// ─── Account carousel card ─────────────────────────────────────────────────────

function AccountCard({ account }: { account: Account }) {
  const C     = useColors();
  const t     = useTranslation();
  const color = account.color ?? C.accent;

  return (
    <View style={[s.card, { width: CARD_W, backgroundColor: C.surface, borderColor: C.border, borderTopColor: color }]}>
      <View style={s.cardHeader}>
        <View style={[s.cardTypeIcon, { backgroundColor: color + '22' }]}>
          <Ionicons name={ACCT_ICON[account.type]} size={16} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <ThemedText type="smallBold" style={{ color: C.text }} numberOfLines={1}>{account.name}</ThemedText>
          <ThemedText style={[s.cardTypeLabel, { color: C.textSecondary }]}>
            {t(account.type as 'bank' | 'mobile_money' | 'cash')}
          </ThemedText>
        </View>
        {!account.is_active && (
          <View style={[s.inactiveBadge, { backgroundColor: C.danger + '22' }]}>
            <ThemedText style={[s.badgeText, { color: C.danger }]}>{t('inactive')}</ThemedText>
          </View>
        )}
      </View>

      <View style={s.cardBalance}>
        <ThemedText style={[s.cardAmount, { color: C.text }]}>{fmt(account.balance)}</ThemedText>
        <ThemedText style={[s.cardCurrency, { color: C.textSecondary }]}>{account.currency}</ThemedText>
      </View>

      <View style={[s.cardDivider, { backgroundColor: C.border }]} />

      <View style={s.cardStats}>
        <View style={s.cardStat}>
          <View style={[s.cardStatIcon, { backgroundColor: C.success + '18' }]}>
            <Ionicons name="arrow-down-outline" size={12} color={C.success} />
          </View>
          <View>
            <ThemedText style={[s.cardStatLabel, { color: C.textSecondary }]}>{t('income')}</ThemedText>
            <ThemedText style={[s.cardStatValue, { color: C.success }]}>
              {account.income_this_month != null ? fmt(account.income_this_month) : '—'} {account.currency}
            </ThemedText>
          </View>
        </View>
        <View style={[s.cardStatDivider, { backgroundColor: C.border }]} />
        <View style={s.cardStat}>
          <View style={[s.cardStatIcon, { backgroundColor: C.danger + '18' }]}>
            <Ionicons name="arrow-up-outline" size={12} color={C.danger} />
          </View>
          <View>
            <ThemedText style={[s.cardStatLabel, { color: C.textSecondary }]}>{t('expenses')}</ThemedText>
            <ThemedText style={[s.cardStatValue, { color: C.danger }]}>
              {account.expenses_this_month != null ? fmt(account.expenses_this_month) : '—'} {account.currency}
            </ThemedText>
          </View>
        </View>
      </View>
    </View>
  );
}

function AddAccountCard() {
  const C = useColors();
  const t = useTranslation();
  return (
    <TouchableOpacity
      style={[s.card, s.addCard, { width: CARD_W, backgroundColor: C.surface, borderColor: C.border }]}
      onPress={() => router.push('/(app)/accounts')} activeOpacity={0.75}>
      <View style={s.addCardInner}>
        <View style={[s.addCardIcon, { backgroundColor: C.accent + '18' }]}>
          <Ionicons name="add" size={28} color={C.accent} />
        </View>
        <ThemedText type="smallBold" style={{ color: C.accent }}>{t('add_account')}</ThemedText>
        <ThemedText type="small" style={{ color: C.textSecondary }}>Banque, Mobile Money ou Caisse</ThemedText>
      </View>
    </TouchableOpacity>
  );
}

// ─── Pagination dots ───────────────────────────────────────────────────────────

function PaginationDots({ total, active }: { total: number; active: number }) {
  const C = useColors();
  if (total <= 1) return null;
  return (
    <View style={s.dots}>
      {Array.from({ length: total }).map((_, i) => (
        <View key={i} style={[s.dot, { backgroundColor: i === active ? C.accent : C.border }, i === active && s.dotActive]} />
      ))}
    </View>
  );
}

// ─── Carousel ─────────────────────────────────────────────────────────────────

function AccountCarousel({ accounts, loading }: { accounts: Account[]; loading: boolean }) {
  const [activeIndex, setActiveIndex] = useState(0);

  function onScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const idx = Math.round(e.nativeEvent.contentOffset.x / (CARD_W + GAP));
    setActiveIndex(idx);
  }

  const items: (Account | 'add')[] = [...accounts, 'add'];

  if (loading) {
    return <View style={{ paddingLeft: H_PAD }}><CardSkeleton /></View>;
  }

  return (
    <View>
      <FlatList
        key={`c-${items.length}`}
        data={items}
        horizontal
        keyExtractor={(item) => (item === 'add' ? 'add' : (item as Account).id)}
        showsHorizontalScrollIndicator={false}
        snapToInterval={CARD_W + GAP}
        decelerationRate="fast"
        contentContainerStyle={{ paddingLeft: H_PAD, paddingRight: PEEK }}
        ItemSeparatorComponent={() => <View style={{ width: GAP }} />}
        onScroll={onScroll}
        scrollEventThrottle={16}
        renderItem={({ item }) => item === 'add' ? <AddAccountCard /> : <AccountCard account={item as Account} />}
      />
      <PaginationDots total={items.length} active={activeIndex} />
    </View>
  );
}

// ─── Quick actions ─────────────────────────────────────────────────────────────

function QuickActions({ onAdd }: { onAdd: (type: TransactionType) => void }) {
  const C = useColors();
  const t = useTranslation();
  const actions = [
    { key: 'income'   as TransactionType, label: t('income'),   icon: 'add-circle-outline'    as const, color: C.success },
    { key: 'expense'  as TransactionType, label: t('expenses'), icon: 'remove-circle-outline' as const, color: C.danger },
    { key: 'transfer' as TransactionType, label: t('transfer'), icon: 'swap-horizontal-outline' as const, color: C.accent },
    { key: null, label: t('accounts'), icon: 'wallet-outline' as const, color: C.info,
      onPress: () => router.push('/(app)/accounts') },
  ] as const;

  return (
    <View style={[s.quickActions, { backgroundColor: C.surface, borderColor: C.border }]}>
      {actions.map((a) => (
        <TouchableOpacity
          key={a.key ?? 'accounts'}
          style={s.quickAction}
          onPress={a.key ? () => onAdd(a.key as TransactionType) : a.onPress}
          activeOpacity={0.7}>
          <View style={[s.quickActionIcon, { backgroundColor: a.color + '20' }]}>
            <Ionicons name={a.icon} size={22} color={a.color} />
          </View>
          <ThemedText style={[s.quickLabel, { color: C.textSecondary }]}>{a.label}</ThemedText>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─── Transaction row ─────────────────────────────────────────────────────────

function TransactionRow({
  tx, orgIsAdmin, onPress,
}: {
  tx: Transaction;
  orgIsAdmin: boolean;
  onPress: () => void;
}) {
  const C = useColors();
  const isIncome   = tx.type === 'income';
  const isExpense  = tx.type === 'expense';
  const isPending  = tx.status === 'pending_approval';
  const amountColor = isIncome ? C.success : isExpense ? C.danger : C.accent;
  const sign = isIncome ? '+' : isExpense ? '−' : '↔';
  const statusColor = tx.status === 'approved' ? C.success : tx.status === 'rejected' ? C.danger : C.warning;

  return (
    <TouchableOpacity
      style={[s.txRow, { backgroundColor: C.surface, borderColor: C.border }]}
      onPress={onPress}
      activeOpacity={0.72}>
      <View style={[s.txIcon, { backgroundColor: amountColor + '18' }]}>
        <Ionicons
          name={isIncome ? 'arrow-down-outline' : isExpense ? 'arrow-up-outline' : 'swap-horizontal-outline'}
          size={18} color={amountColor}
        />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <ThemedText type="smallBold" style={{ color: C.text }} numberOfLines={1}>
          {tx.category ?? tx.type_label}
        </ThemedText>
        <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
          {tx.account_name} · {new Date(tx.transacted_at).toLocaleDateString('fr-FR')}
        </ThemedText>
        {isPending && (
          <ThemedText style={{ fontSize: 10, color: statusColor, fontWeight: '600' }}>
            ⏳ {tx.status_label}
            {orgIsAdmin && '  · Appuyer pour valider'}
          </ThemedText>
        )}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <ThemedText type="smallBold" style={{ color: amountColor }}>
          {sign} {(tx.amount / 100).toLocaleString('fr-FR')} {tx.currency}
        </ThemedText>
        <Ionicons name="chevron-forward" size={14} color={C.textTertiary} />
      </View>
    </TouchableOpacity>
  );
}

// ─── Pending approvals banner ─────────────────────────────────────────────────

function PendingBanner({ count, onPress, C }: { count: number; onPress: () => void; C: ReturnType<typeof useColors> }) {
  if (count === 0) return null;
  return (
    <TouchableOpacity
      style={[s.pendingBanner, { backgroundColor: C.warning + '18', borderColor: C.warning + '50' }]}
      onPress={onPress} activeOpacity={0.8}>
      <Ionicons name="time-outline" size={18} color={C.warning} />
      <ThemedText style={{ color: C.warning, fontWeight: '600', flex: 1, fontSize: 13 }}>
        {count} transaction{count > 1 ? 's' : ''} en attente d'approbation
      </ThemedText>
      <Ionicons name="chevron-forward" size={16} color={C.warning} />
    </TouchableOpacity>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function DashboardScreen() {
  const C    = useColors();
  const t    = useTranslation();
  const user = useAuthStore((s) => s.user);

  const [showOrgSwitcher, setShowOrgSwitcher] = useState(false);
  const [showAddTx, setShowAddTx]             = useState(false);
  const [addTxType, setAddTxType]             = useState<TransactionType>('income');
  const setSelectedTransaction = useTransactionStore((s) => s.setSelected);
  const [refreshing, setRefreshing]           = useState(false);

  const queryClient = useQueryClient();

  const { data: orgs = [], isLoading: orgsLoading } = useOrganisations();
  const { selectedOrgId, setSelectedOrgId }          = useOrgStore();

  useEffect(() => {
    if (!selectedOrgId && orgs.length > 0) setSelectedOrgId(orgs[0].id);
  }, [orgs, selectedOrgId, setSelectedOrgId]);

  const currentOrg     = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];
  const isAdmin        = currentOrg?.my_role === 'admin';

  const { data: accounts = [], isLoading: accountsLoading } = useAccounts(currentOrg?.id);
  const activeAccounts = accounts.filter((a) => a.is_active);

  const { data: transactions = [], isLoading: txLoading }   = useTransactions(currentOrg?.id);
  const { data: pending = [] }                               = usePendingTransactions(isAdmin ? currentOrg?.id : undefined);

  const hour     = new Date().getHours();
  const greeting = hour < 12 ? t('greeting_morning') : hour < 18 ? t('greeting_afternoon') : t('greeting_evening');

  function openAddTx(type: TransactionType) {
    setAddTxType(type);
    setShowAddTx(true);
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await queryClient.invalidateQueries({ queryKey: ['organisations'] });
    await queryClient.invalidateQueries({ queryKey: ['accounts', currentOrg?.id] });
    await queryClient.invalidateQueries({ queryKey: ['transactions', currentOrg?.id] });
    setRefreshing(false);
  }, [queryClient, currentOrg?.id]);

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.background }]} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: Spacing.five }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={C.accent}
            colors={[C.accent]}
          />
        }>

        {/* Header */}
        <View style={[s.header, { paddingHorizontal: H_PAD }]}>
          <View style={{ flex: 1, gap: 3 }}>
            <ThemedText style={[s.greeting, { color: C.textSecondary }]}>{greeting},</ThemedText>
            <ThemedText style={[s.userName, { color: C.text }]}>
              {user?.first_name ?? '—'} {user?.last_name ?? ''}
            </ThemedText>
            {currentOrg && !orgsLoading && (
              <TouchableOpacity
                style={[s.orgPill, { backgroundColor: C.surface, borderColor: C.border }]}
                onPress={() => setShowOrgSwitcher(true)} activeOpacity={0.75}>
                <Ionicons name={ORG_ICON[currentOrg.type] ?? 'business-outline'} size={13} color={C.accent} />
                <ThemedText style={[s.orgPillName, { color: C.text }]} numberOfLines={1}>{currentOrg.name}</ThemedText>
                <ThemedText style={[s.orgPillType, { color: C.textSecondary }]}>{currentOrg.type_label}</ThemedText>
                <Ionicons name="chevron-down" size={12} color={C.textSecondary} />
              </TouchableOpacity>
            )}
          </View>
          <View style={s.headerActions}>
            <NotificationsBell />
            <TouchableOpacity
              onPress={() => router.push('/(app)/settings')}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="settings-outline" size={24} color={C.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Pending approvals banner (admin only) */}
        {isAdmin && (
          <View style={{ paddingHorizontal: H_PAD, marginTop: Spacing.two }}>
            <PendingBanner count={pending.length} onPress={() => {}} C={C} />
          </View>
        )}

        {/* Accounts section header */}
        <View style={[s.sectionRow, { paddingHorizontal: H_PAD, marginTop: Spacing.three }]}>
          <ThemedText style={[s.sectionTitle, { color: C.text }]}>
            {activeAccounts.length > 0
              ? `${activeAccounts.length} compte${activeAccounts.length > 1 ? 's' : ''}`
              : t('my_accounts')}
          </ThemedText>
          <TouchableOpacity onPress={() => router.push('/(app)/accounts')} activeOpacity={0.7}>
            <ThemedText style={[s.sectionLink, { color: C.accent }]}>{t('manage')}</ThemedText>
          </TouchableOpacity>
        </View>

        {/* Account carousel */}
        <View style={{ marginTop: Spacing.two }}>
          <AccountCarousel accounts={activeAccounts} loading={accountsLoading || orgsLoading} />
        </View>

        {/* Quick actions */}
        <View style={{ paddingHorizontal: H_PAD, marginTop: Spacing.four }}>
          <QuickActions onAdd={openAddTx} />
        </View>

        {/* Transactions */}
        <View style={{ paddingHorizontal: H_PAD, marginTop: Spacing.four, gap: Spacing.two }}>
          <View style={s.sectionRow}>
            <ThemedText style={[s.sectionTitle, { color: C.text }]}>{t('latest_transactions')}</ThemedText>
            <TouchableOpacity onPress={() => openAddTx('income')} activeOpacity={0.7}>
              <ThemedText style={[s.sectionLink, { color: C.accent }]}>+ Ajouter</ThemedText>
            </TouchableOpacity>
          </View>

          {/* Skeleton loader */}
          {txLoading && (
            <View style={{ gap: Spacing.two }}>
              {[1, 2, 3].map((i) => (
                <View key={i} style={[s.txRow, { backgroundColor: C.surface, borderColor: C.border }]}>
                  <Skeleton width={40} height={40} borderRadius={12} />
                  <View style={{ flex: 1, gap: 8 }}>
                    <Skeleton width={120} height={13} />
                    <Skeleton width={80} height={10} />
                  </View>
                  <Skeleton width={70} height={13} />
                </View>
              ))}
            </View>
          )}

          {/* Empty state */}
          {!txLoading && transactions.length === 0 && (
            <View style={[s.emptyCard, { backgroundColor: C.surface, borderColor: C.border }]}>
              <View style={[s.emptyIconWrap, { backgroundColor: C.accent + '15' }]}>
                <Ionicons name="receipt-outline" size={28} color={C.accent} />
              </View>
              <ThemedText type="smallBold" style={{ color: C.text }}>{t('no_transactions')}</ThemedText>
              <ThemedText style={[s.emptyText, { color: C.textSecondary }]}>{t('no_transactions_sub')}</ThemedText>
              <TouchableOpacity
                style={[s.addTxBtn, { backgroundColor: C.accent }]}
                onPress={() => openAddTx('income')} activeOpacity={0.8}>
                <Ionicons name="add" size={16} color={C.accentFg} />
                <ThemedText style={[s.addTxBtnText, { color: C.accentFg }]}>{t('add_transaction')}</ThemedText>
              </TouchableOpacity>
            </View>
          )}

          {/* Transaction list */}
          {!txLoading && transactions.slice(0, 5).map((tx) => (
            <TransactionRow
              key={tx.id}
              tx={tx}
              orgIsAdmin={isAdmin}
              onPress={() => {
                setSelectedTransaction(tx);
                router.push('/(app)/transaction-detail');
              }}
            />
          ))}
        </View>
      </ScrollView>

      <OrgSwitcher visible={showOrgSwitcher} organisations={orgs} onClose={() => setShowOrgSwitcher(false)} />

      {/* Modal ajout transaction — démonté entre ouvertures pour reset le type */}
      {showAddTx && currentOrg && (
        <AddTransactionModal
          visible={showAddTx}
          onClose={() => setShowAddTx(false)}
          organisationId={currentOrg.id}
          accounts={activeAccounts}
          defaultType={addTxType}
        />
      )}

    </SafeAreaView>
  );
}

// ─── Static layout styles (no colors) ────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingTop: Spacing.two },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.three },
  greeting: { fontSize: 13 },
  userName: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  avatar: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '700', fontSize: 16 },
  orgPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, borderWidth: 1, marginTop: 4,
  },
  orgPillName: { fontWeight: '600', fontSize: 13, maxWidth: 130 },
  orgPillType: { fontSize: 10 },

  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  sectionLink: { fontSize: 13 },

  // Carousel card
  card: {
    borderRadius: 20, borderWidth: 1, borderTopWidth: 4,
    padding: Spacing.three, gap: Spacing.two, minHeight: 195,
    overflow: 'visible',
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  cardTypeIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  cardTypeLabel: { fontSize: 11, marginTop: 1 },
  inactiveBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  badgeText: { fontSize: 10, fontWeight: '600' },
  cardBalance: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  cardAmount: {
    fontSize: 26, fontWeight: '700', letterSpacing: -0.3, flexShrink: 1,
    lineHeight: 32, includeFontPadding: false,
  },
  cardCurrency: { fontSize: 14, fontWeight: '600' },
  cardDivider: { height: 1 },
  cardStats: { flexDirection: 'row', alignItems: 'center' },
  cardStat: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardStatIcon: { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  cardStatLabel: { fontSize: 11 },
  cardStatValue: { fontSize: 13, fontWeight: '600' },
  cardStatDivider: { width: 1, height: 30, marginHorizontal: 8 },

  // Add card
  addCard: { justifyContent: 'center', minHeight: 190 },
  addCardInner: { alignItems: 'center', gap: Spacing.one },
  addCardIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },

  // Dots
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 },
  dot: { height: 6, width: 6, borderRadius: 3 },
  dotActive: { width: 20 },

  // Quick actions
  quickActions: {
    flexDirection: 'row', justifyContent: 'space-between',
    borderRadius: 20, padding: Spacing.three, borderWidth: 1,
  },
  quickAction: { alignItems: 'center', gap: 6, flex: 1 },
  quickActionIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  quickLabel: { fontSize: 11 },

  // Transactions empty
  emptyCard: { borderRadius: 20, padding: Spacing.five, alignItems: 'center', gap: Spacing.two, borderWidth: 1 },
  emptyIconWrap: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  emptyText: { fontSize: 13, textAlign: 'center', lineHeight: 20 },
  addTxBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: Spacing.four, paddingVertical: 10, borderRadius: 14, marginTop: Spacing.two },
  addTxBtnText: { fontWeight: '700', fontSize: 14 },

  // Transaction rows
  txRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderRadius: 14, padding: 12, borderWidth: 1,
  },
  txIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  approveBtn: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },

  // Pending banner
  pendingBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: 14, padding: 12, borderWidth: 1,
  },
});
