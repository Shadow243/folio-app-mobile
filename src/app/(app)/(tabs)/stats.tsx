import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Dimensions, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { BarChart, PieChart, ProgressChart } from 'react-native-chart-kit';

import { OrgSwitcherButton } from '@/components/org-switcher';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useAccounts, useBalancesByCurrency } from '@/hooks/use-accounts';
import { useBudgets } from '@/hooks/use-budgets';
import { useProjects } from '@/hooks/use-projects';
import { useLoans } from '@/hooks/use-loans';
import { useTransactions } from '@/hooks/use-transactions';
import { useOrganisations } from '@/hooks/use-organisations';
import { useOrgStore } from '@/store/organisation.store';

const { width: SCREEN_W } = Dimensions.get('window');
const CHART_W = SCREEN_W - Spacing.four * 2 - 2; // card padding × 2 + border

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(centimes: number, currency = ''): string {
  const n = centimes / 100;
  const s = n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)}M`
          : n >= 1_000     ? `${(n / 1_000).toFixed(0)}k`
          : Math.round(n).toLocaleString('fr-FR');
  return currency ? `${s} ${currency}` : s;
}

const CAT_COLORS = ['#B5F23D', '#3B82F6', '#F59E0B', '#8B5CF6', '#14B8A6', '#F97316', '#EC4899'];

// ─── Section header ───────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const C = useColors();
  return (
    <View style={{ gap: 10 }}>
      <ThemedText style={{ fontSize: 11, fontWeight: '700', color: C.textSecondary, letterSpacing: 1 }}>
        {title}
      </ThemedText>
      {children}
    </View>
  );
}

// ─── Stat card (2 per row) ────────────────────────────────────────────────────

function StatCard({ icon, label, value, sub, color }: {
  icon: string; label: string; value: string; sub?: string; color: string;
}) {
  const C = useColors();
  return (
    <View style={[sc.wrap, { backgroundColor: C.surface, borderColor: C.border }]}>
      <View style={[sc.iconBox, { backgroundColor: color + '18' }]}>
        <Ionicons name={icon as any} size={18} color={color} />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>{label}</ThemedText>
        <ThemedText style={{ fontSize: 14, fontWeight: '800', color: C.text }} numberOfLines={1}>{value}</ThemedText>
        {sub && <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>{sub}</ThemedText>}
      </View>
    </View>
  );
}

const sc = StyleSheet.create({
  wrap: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, borderWidth: 1, padding: 12 },
  iconBox: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});

// ─── Progress row ─────────────────────────────────────────────────────────────

function ProgressRow({ label, pct, left, right, color }: {
  label: string; pct: number; left: string; right: string; color: string;
}) {
  const C = useColors();
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <ThemedText style={{ fontSize: 12, color: C.text, fontWeight: '600', flex: 1 }} numberOfLines={1}>{label}</ThemedText>
        <ThemedText style={{ fontSize: 11, color, fontWeight: '700' }}>{pct}%</ThemedText>
      </View>
      <View style={[pb.bg, { backgroundColor: C.border }]}>
        <View style={[pb.fill, { width: `${Math.min(pct, 100)}%` as any, backgroundColor: color }]} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <ThemedText style={{ fontSize: 10, color }}>{left}</ThemedText>
        <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>{right}</ThemedText>
      </View>
    </View>
  );
}

const pb = StyleSheet.create({
  bg: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});

// ─── Pie legend row ───────────────────────────────────────────────────────────

function LegendItem({ color, label, value, pct }: { color: string; label: string; value: string; pct: number }) {
  const C = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color, flexShrink: 0 }} />
      <ThemedText style={{ flex: 1, fontSize: 11, color: C.textSecondary }} numberOfLines={1}>{label}</ThemedText>
      <ThemedText style={{ fontSize: 11, fontWeight: '700', color: C.text }}>{value}</ThemedText>
      <ThemedText style={{ fontSize: 10, color, width: 32, textAlign: 'right' }}>{pct}%</ThemedText>
    </View>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function StatsScreen() {
  const C  = useColors();
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const { data: orgs = [] } = useOrganisations();
  const { selectedOrgId }   = useOrgStore();
  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];
  const orgId = currentOrg?.id;

  const { data: accounts  = [], isLoading: aLoad } = useAccounts(orgId);
  const { data: budgets   = [], isLoading: bLoad } = useBudgets(orgId);
  const { data: projects  = [], isLoading: pLoad } = useProjects(orgId);
  const { data: loans     = [], isLoading: lLoad } = useLoans(orgId);
  const { data: transactions = [] }                = useTransactions(orgId);
  const balances = useBalancesByCurrency(accounts);

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['accounts', orgId] }),
      qc.invalidateQueries({ queryKey: ['budgets', orgId] }),
      qc.invalidateQueries({ queryKey: ['projects', orgId] }),
      qc.invalidateQueries({ queryKey: ['loans', orgId] }),
      qc.invalidateQueries({ queryKey: ['transactions', orgId] }),
    ]);
    setRefreshing(false);
  }

  // ── Computed values ──────────────────────────────────────────────────────────

  const activeAccounts = accounts.filter((a) => a.is_active);
  const primaryCurr    = balances[0]?.currency ?? 'XOF';
  const totalIncome    = activeAccounts.reduce((s, a) => s + (a.income_this_month ?? 0), 0);
  const totalExpenses  = activeAccounts.reduce((s, a) => s + (a.expenses_this_month ?? 0), 0);
  const netFlow        = totalIncome - totalExpenses;

  // Bar chart: income vs expenses per account
  const accountsForChart = activeAccounts.slice(0, 4);
  const incomeData    = accountsForChart.map((a) => Math.max((a.income_this_month ?? 0) / 100, 0));
  const expensesData  = accountsForChart.map((a) => Math.max((a.expenses_this_month ?? 0) / 100, 0));
  const accountLabels = accountsForChart.map((a) => a.name.substring(0, 5));

  // Dépenses par catégorie ce mois
  const thisMonth = new Date().toISOString().slice(0, 7);
  const byCat: Record<string, number> = {};
  transactions
    .filter((t) => t.type === 'expense' && t.status === 'approved' && t.transacted_at.slice(0, 7) === thisMonth)
    .forEach((t) => { const cat = t.category ?? 'Autre'; byCat[cat] = (byCat[cat] ?? 0) + t.amount; });
  const catEntries    = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const totalCatExp   = catEntries.reduce((s, [, v]) => s + v, 0);
  const pieData       = catEntries.map(([name, population], i) => ({
    name,
    population: Math.round(population / 100),
    color: CAT_COLORS[i % CAT_COLORS.length],
    legendFontColor: C.textSecondary,
    legendFontSize: 11,
  }));

  // Loans
  const activeLoans  = loans.filter((l) => l.status === 'active');
  const overdueLoans = loans.filter((l) => l.status === 'overdue');
  const totalLent    = activeLoans.filter((l) => l.direction === 'lent').reduce((s, l) => s + l.amount_remaining, 0);
  const totalBorr    = activeLoans.filter((l) => l.direction === 'borrowed').reduce((s, l) => s + l.amount_remaining, 0);

  // Budget progress ring chart
  const activeBudgets    = budgets.filter((b) => b.is_active).slice(0, 4);
  const budgetRingData   = activeBudgets.map((b) => Math.min(b.progress_percent / 100, 1));
  const budgetRingColors = activeBudgets.map((b) =>
    b.status === 'over' ? C.danger : b.status === 'warning' ? C.warning : C.success
  );

  // Chart config factory
  const chartCfg = (color = C.accent) => ({
    backgroundColor: C.surface,
    backgroundGradientFrom: C.surface,
    backgroundGradientTo: C.surface,
    decimalPlaces: 0,
    color: (opacity = 1) => `${color}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`,
    labelColor: () => C.textSecondary,
    propsForBackgroundLines: { stroke: C.border, strokeWidth: 1 },
    propsForLabels: { fontSize: 10 },
  });

  if (!currentOrg) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.background, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="stats-chart-outline" size={40} color={C.textSecondary} />
        <ThemedText style={{ color: C.textSecondary, marginTop: 8 }}>Sélectionnez une organisation</ThemedText>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.background }]} edges={['top', 'left', 'right']}>
      <View style={[s.header, { borderBottomColor: C.border }]}>
        <View style={{ gap: 2 }}>
          <ThemedText style={[s.title, { color: C.text }]}>Statistiques</ThemedText>
          <OrgSwitcherButton />
        </View>
        <View style={[s.iconBox, { backgroundColor: C.accent + '18' }]}>
          <Ionicons name="stats-chart" size={22} color={C.accent} />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={s.body}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} colors={[C.accent]} />}>

        {/* ── Bilan du mois ─────────────────────────────────────────────────── */}
        <Section title="BILAN DU MOIS">
          <View style={[s.bilanCard, { backgroundColor: C.surface, borderColor: C.border }]}>
            <View>
              <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>Flux net</ThemedText>
              <ThemedText style={{ fontSize: 30, fontWeight: '900', color: netFlow >= 0 ? C.success : C.danger }}>
                {netFlow >= 0 ? '+' : '−'}{fmt(Math.abs(netFlow), primaryCurr)}
              </ThemedText>
            </View>
            <View style={s.bilanRow}>
              <View style={[s.bilanItem, { backgroundColor: C.success + '10', borderColor: C.success + '25' }]}>
                <Ionicons name="arrow-down-circle" size={18} color={C.success} />
                <View>
                  <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>Revenus</ThemedText>
                  <ThemedText style={{ fontSize: 14, fontWeight: '800', color: C.success }}>
                    {fmt(totalIncome, primaryCurr)}
                  </ThemedText>
                </View>
              </View>
              <View style={[s.bilanItem, { backgroundColor: C.danger + '10', borderColor: C.danger + '25' }]}>
                <Ionicons name="arrow-up-circle" size={18} color={C.danger} />
                <View>
                  <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>Dépenses</ThemedText>
                  <ThemedText style={{ fontSize: 14, fontWeight: '800', color: C.danger }}>
                    {fmt(totalExpenses, primaryCurr)}
                  </ThemedText>
                </View>
              </View>
            </View>
          </View>
        </Section>

        {/* ── Bar chart revenus vs dépenses ─────────────────────────────────── */}
        {!aLoad && accountsForChart.length > 0 && (
          <Section title="REVENUS VS DÉPENSES PAR COMPTE">
            <View style={[s.chartCard, { backgroundColor: C.surface, borderColor: C.border }]}>
              <View style={{ flexDirection: 'row', gap: 16, marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: C.success }} />
                  <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>Revenus</ThemedText>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: C.danger }} />
                  <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>Dépenses</ThemedText>
                </View>
              </View>
              <BarChart
                data={{
                  labels: accountLabels,
                  datasets: [
                    { data: incomeData,   color: () => C.success },
                    { data: expensesData, color: () => C.danger  },
                  ],
                  legend: [],
                }}
                width={CHART_W - Spacing.three * 2}
                height={180}
                chartConfig={chartCfg(C.accent)}
                withCustomBarColorFromData
                flatColor
                showBarTops={false}
                withInnerLines={false}
                style={{ borderRadius: 8 }}
                yAxisLabel=""
                yAxisSuffix=""
                fromZero
              />
            </View>
          </Section>
        )}

        {/* ── Pie chart — dépenses par catégorie ───────────────────────────── */}
        <Section title="DÉPENSES PAR CATÉGORIE CE MOIS">
          {pieData.length === 0 ? (
            <View style={[s.emptyBox, { backgroundColor: C.surface, borderColor: C.border }]}>
              <Ionicons name="pie-chart-outline" size={28} color={C.textSecondary} />
              <ThemedText style={{ color: C.textSecondary, fontSize: 13 }}>Aucune dépense ce mois</ThemedText>
            </View>
          ) : (
            <View style={[s.chartCard, { backgroundColor: C.surface, borderColor: C.border }]}>
              <PieChart
                data={pieData}
                width={CHART_W - Spacing.three * 2}
                height={180}
                chartConfig={chartCfg()}
                accessor="population"
                backgroundColor="transparent"
                paddingLeft="8"
                hasLegend={false}
                center={[CHART_W / 4 - 16, 0]}
                absolute={false}
              />
              {/* Légende custom */}
              <View style={{ gap: 6, marginTop: 8 }}>
                {catEntries.map(([cat, amt], i) => {
                  const pct = totalCatExp > 0 ? Math.round((amt / totalCatExp) * 100) : 0;
                  return (
                    <LegendItem
                      key={cat}
                      color={CAT_COLORS[i % CAT_COLORS.length]}
                      label={cat}
                      value={fmt(amt, primaryCurr)}
                      pct={pct}
                    />
                  );
                })}
              </View>
            </View>
          )}
        </Section>

        {/* ── Progress rings — budgets ───────────────────────────────────────── */}
        {!bLoad && activeBudgets.length > 0 && (
          <Section title="BUDGETS EN ANNEAUX">
            <View style={[s.chartCard, { backgroundColor: C.surface, borderColor: C.border }]}>
              <ProgressChart
                data={{ labels: activeBudgets.map((b) => b.name.substring(0, 5)), data: budgetRingData }}
                width={CHART_W - Spacing.three * 2}
                height={160}
                strokeWidth={10}
                radius={28}
                chartConfig={{
                  ...chartCfg(),
                  color: (opacity, index) => {
                    const col = budgetRingColors[index ?? 0] ?? C.accent;
                    return `${col}${Math.round((opacity ?? 1) * 255).toString(16).padStart(2, '0')}`;
                  },
                }}
                hideLegend={false}
                style={{ borderRadius: 8 }}
              />
              {/* Barres détaillées */}
              <View style={{ gap: 10, marginTop: 8 }}>
                {activeBudgets.map((b) => {
                  const color = b.status === 'over' ? C.danger : b.status === 'warning' ? C.warning : C.success;
                  return (
                    <ProgressRow
                      key={b.id}
                      label={b.name}
                      pct={b.progress_percent}
                      left={`${fmt(b.spent, b.currency)} ${b.currency}`}
                      right={`/ ${fmt(b.amount, b.currency)} ${b.currency}`}
                      color={color}
                    />
                  );
                })}
              </View>
            </View>
          </Section>
        )}

        {/* ── Barres — budgets restants ─────────────────────────────────────── */}
        {!bLoad && budgets.filter((b) => b.is_active).length > activeBudgets.length && (
          <Section title="TOUS LES BUDGETS">
            <View style={[s.chartCard, { backgroundColor: C.surface, borderColor: C.border, gap: 10 }]}>
              {budgets.filter((b) => b.is_active).map((b) => {
                const color = b.status === 'over' ? C.danger : b.status === 'warning' ? C.warning : C.success;
                return (
                  <ProgressRow
                    key={b.id}
                    label={b.name}
                    pct={b.progress_percent}
                    left={`${fmt(b.spent, b.currency)} ${b.currency}`}
                    right={`/ ${fmt(b.amount, b.currency)} ${b.currency}`}
                    color={color}
                  />
                );
              })}
            </View>
          </Section>
        )}

        {/* ── Projets ───────────────────────────────────────────────────────── */}
        <Section title="AVANCEMENT DES PROJETS">
          {pLoad ? (
            <Skeleton width="100%" height={100} />
          ) : projects.filter((p) => !p.is_completed).length === 0 ? (
            <View style={[s.emptyBox, { backgroundColor: C.surface, borderColor: C.border }]}>
              <Ionicons name="rocket-outline" size={28} color={C.textSecondary} />
              <ThemedText style={{ color: C.textSecondary, fontSize: 13 }}>Aucun projet actif</ThemedText>
            </View>
          ) : (
            <View style={[s.chartCard, { backgroundColor: C.surface, borderColor: C.border, gap: 12 }]}>
              {projects.filter((p) => !p.is_completed).map((p) => {
                const color = p.progress_percent >= 100 ? C.danger : (p.color ?? C.accent);
                return (
                  <ProgressRow
                    key={p.id}
                    label={p.name}
                    pct={p.progress_percent}
                    left={`${fmt(p.spent, p.currency)} ${p.currency}`}
                    right={`/ ${fmt(p.target_amount, p.currency)} ${p.currency}`}
                    color={color}
                  />
                );
              })}
            </View>
          )}
        </Section>

        {/* ── Prêts ─────────────────────────────────────────────────────────── */}
        <Section title="PRÊTS EN COURS">
          {lLoad ? (
            <Skeleton width="100%" height={80} />
          ) : (
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <StatCard
                  icon="arrow-forward-circle-outline"
                  label="Prêtés (restant)"
                  value={fmt(totalLent, primaryCurr)}
                  sub={`${activeLoans.filter((l) => l.direction === 'lent').length} prêt(s)`}
                  color={C.success}
                />
                <StatCard
                  icon="arrow-back-circle-outline"
                  label="Empruntés (restant)"
                  value={fmt(totalBorr, primaryCurr)}
                  sub={`${activeLoans.filter((l) => l.direction === 'borrowed').length} prêt(s)`}
                  color={C.danger}
                />
              </View>

              {/* Pie chart prêts */}
              {totalLent + totalBorr > 0 && (
                <View style={[s.chartCard, { backgroundColor: C.surface, borderColor: C.border }]}>
                  <PieChart
                    data={[
                      { name: 'Prêtés', population: Math.round(totalLent / 100), color: C.success, legendFontColor: C.textSecondary, legendFontSize: 11 },
                      { name: 'Empruntés', population: Math.round(totalBorr / 100), color: C.danger, legendFontColor: C.textSecondary, legendFontSize: 11 },
                    ]}
                    width={CHART_W - Spacing.three * 2}
                    height={140}
                    chartConfig={chartCfg()}
                    accessor="population"
                    backgroundColor="transparent"
                    paddingLeft="8"
                    absolute={false}
                  />
                  {overdueLoans.length > 0 && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                      <Ionicons name="warning-outline" size={13} color={C.danger} />
                      <ThemedText style={{ fontSize: 11, color: C.danger, fontWeight: '700' }}>
                        {overdueLoans.length} prêt{overdueLoans.length > 1 ? 's' : ''} en retard
                      </ThemedText>
                    </View>
                  )}
                </View>
              )}
            </View>
          )}
        </Section>

        {/* ── Soldes par devise ─────────────────────────────────────────────── */}
        {!aLoad && balances.length > 0 && (
          <Section title="SOLDES PAR DEVISE">
            <View style={[s.chartCard, { backgroundColor: C.surface, borderColor: C.border }]}>
              <BarChart
                data={{
                  labels: balances.slice(0, 4).map((b) => b.currency),
                  datasets: [{ data: balances.slice(0, 4).map((b) => Math.max(b.total / 100, 0)) }],
                }}
                width={CHART_W - Spacing.three * 2}
                height={160}
                chartConfig={{
                  ...chartCfg(C.accent),
                  color: (opacity = 1, index = 0) => {
                    const cols = [C.accent, '#3B82F6', '#F59E0B', '#8B5CF6'];
                    const col = cols[index % cols.length];
                    return `${col}${Math.round(opacity * 255).toString(16).padStart(2, '0')}`;
                  },
                }}
                withInnerLines={false}
                showBarTops={false}
                fromZero
                yAxisLabel=""
                yAxisSuffix=""
                style={{ borderRadius: 8 }}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
                {balances.map((b, i) => {
                  const cols = [C.accent, '#3B82F6', '#F59E0B', '#8B5CF6'];
                  return (
                    <View key={b.currency} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: cols[i % cols.length] }} />
                      <ThemedText style={{ fontSize: 10, color: C.textSecondary }}>
                        {b.currency}: {fmt(b.total)} · {b.accountCount} cpt
                      </ThemedText>
                    </View>
                  );
                })}
              </View>
            </View>
          </Section>
        )}

        <View style={{ height: Spacing.four }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.four, paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 26, fontWeight: '700' },
  iconBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  body: { padding: Spacing.four, gap: Spacing.four, paddingBottom: 40 },
  bilanCard: { borderRadius: 16, borderWidth: 1, padding: Spacing.three, gap: 10 },
  bilanRow: { flexDirection: 'row', gap: 8 },
  bilanItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, borderWidth: 1, padding: 10 },
  chartCard: { borderRadius: 16, borderWidth: 1, padding: Spacing.three, overflow: 'hidden' },
  emptyBox: { borderRadius: 14, borderWidth: 1, padding: Spacing.three, alignItems: 'center', gap: 6 },
});
