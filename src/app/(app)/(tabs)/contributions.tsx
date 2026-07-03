import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert, Modal, RefreshControl, ScrollView, StyleSheet,
  TouchableOpacity, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { UserSearchInput } from '@/components/user-search-input';
import { UserSearchResult } from '@/hooks/use-user-search';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ModalView } from '@/components/modal-view';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useAccounts } from '@/hooks/use-accounts';
import {
  ContributionGroup, ContributionMember,
  useAddMember, useContributions, useCreateContribution,
  useMarkTontineReceived, useRecordPayment,
} from '@/hooks/use-contributions';
import { useOrganisations } from '@/hooks/use-organisations';
import { getErrorMessage } from '@/lib/api';
import { useOrgStore } from '@/store/organisation.store';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(centimes: number, currency: string): string {
  const n = centimes / 100;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M ${currency}`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k ${currency}`;
  return `${n.toLocaleString('fr-FR')} ${currency}`;
}

const PERIODS = [
  { value: 'monthly', label: 'Mensuel' },
  { value: 'weekly', label: 'Hebdo' },
  { value: 'annual', label: 'Annuel' },
];
const CURRENCIES = ['XOF', 'XAF', 'EUR', 'USD'];

// ─── Member row ───────────────────────────────────────────────────────────────

function MemberRow({
  member, group, orgId, isTontine,
}: {
  member: ContributionMember;
  group: ContributionGroup;
  orgId: string;
  isTontine: boolean;
}) {
  const C      = useColors();
  const pay    = useRecordPayment(orgId, group.id);
  const markRx = useMarkTontineReceived(orgId, group.id);

  async function handlePay() {
    try {
      await pay.mutateAsync({ member_id: member.id });
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  async function handleMarkReceived() {
    Alert.alert(
      'Confirmer',
      `Marquer ${member.name} comme ayant reçu le pot de tontine ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Confirmer',
          onPress: async () => {
            try { await markRx.mutateAsync(member.id); }
            catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
          },
        },
      ]
    );
  }

  return (
    <View style={[s.memberRow, { backgroundColor: C.surface, borderColor: C.border }]}>
      {/* Indicateur tontine reçu */}
      {isTontine && (
        <View style={[s.orderBadge, {
          backgroundColor: member.has_received_tontine ? C.success + '20' : C.border,
        }]}>
          <ThemedText style={{ fontSize: 11, color: member.has_received_tontine ? C.success : C.textSecondary, fontWeight: '700' }}>
            #{member.tontine_order}
          </ThemedText>
        </View>
      )}

      <View style={{ flex: 1 }}>
        <ThemedText type="smallBold" style={{ color: C.text }}>{member.name}</ThemedText>
        {member.phone && (
          <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>{member.phone}</ThemedText>
        )}
        {isTontine && member.has_received_tontine && (
          <ThemedText style={{ fontSize: 11, color: C.success }}>Pot reçu ✓</ThemedText>
        )}
      </View>

      <View style={s.memberActions}>
        {/* Statut paiement cycle */}
        {member.paid_this_cycle ? (
          <View style={[s.paidBadge, { backgroundColor: C.success + '18' }]}>
            <Ionicons name="checkmark-circle" size={14} color={C.success} />
            <ThemedText style={{ fontSize: 11, color: C.success, fontWeight: '600' }}>Payé</ThemedText>
          </View>
        ) : (
          <TouchableOpacity
            style={[s.payBtn, { backgroundColor: C.accent }]}
            onPress={handlePay}
            disabled={pay.isPending}
            activeOpacity={0.8}>
            <ThemedText style={{ color: C.accentFg, fontSize: 12, fontWeight: '700' }}>
              {pay.isPending ? '...' : 'Payer'}
            </ThemedText>
          </TouchableOpacity>
        )}

        {/* Bouton "reçu" pour tontine */}
        {isTontine && !member.has_received_tontine && (
          <TouchableOpacity
            style={[s.rxBtn, { borderColor: C.info + '60', backgroundColor: C.info + '12' }]}
            onPress={handleMarkReceived}
            disabled={markRx.isPending}
            activeOpacity={0.75}>
            <ThemedText style={{ fontSize: 11, color: C.info, fontWeight: '600' }}>Reçu</ThemedText>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

// ─── Group card ───────────────────────────────────────────────────────────────

function GroupCard({ group, orgId }: { group: ContributionGroup; orgId: string }) {
  const C = useColors();
  const isTontine = group.type === 'tontine';
  const pct = group.total_expected_cycle > 0
    ? Math.min(100, Math.round((group.total_collected_cycle / group.total_expected_cycle) * 100))
    : 0;
  const color = isTontine ? C.info : C.accent;

  return (
    <View style={[s.groupCard, { backgroundColor: C.surface, borderColor: C.border, borderTopColor: color }]}>
      {/* Header */}
      <View style={s.groupHeader}>
        <View style={[s.typeBadge, { backgroundColor: color + '18' }]}>
          <Ionicons name={isTontine ? 'refresh-circle-outline' : 'people-outline'} size={14} color={color} />
          <ThemedText style={{ fontSize: 11, color, fontWeight: '700' }}>{group.type_label}</ThemedText>
        </View>
        <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>{group.period_label}</ThemedText>
      </View>

      <ThemedText style={[s.groupName, { color: C.text }]}>{group.name}</ThemedText>

      {/* Stats cycle */}
      <View style={s.statsRow}>
        <View>
          <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>Collecté ({group.current_cycle_label})</ThemedText>
          <ThemedText style={{ fontSize: 16, fontWeight: '700', color }}>
            {fmt(group.total_collected_cycle, group.currency)}
          </ThemedText>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>Attendu</ThemedText>
          <ThemedText style={{ fontSize: 14, fontWeight: '600', color: C.text }}>
            {fmt(group.total_expected_cycle, group.currency)}
          </ThemedText>
        </View>
      </View>

      {/* Barre de progression */}
      <View style={[s.progressBg, { backgroundColor: C.border }]}>
        <View style={[s.progressFill, { width: `${pct}%` as any, backgroundColor: color }]} />
      </View>
      <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
        {group.paid_count}/{group.members_count} membres · {pct}%
      </ThemedText>

      {/* Liste membres */}
      {group.members.length > 0 && (
        <View style={[s.membersList, { borderTopColor: C.border }]}>
          {group.members.map((m) => (
            <MemberRow key={m.id} member={m} group={group} orgId={orgId} isTontine={isTontine} />
          ))}
        </View>
      )}
    </View>
  );
}

// ─── Add member modal ─────────────────────────────────────────────────────────

function AddMemberModal({
  visible, onClose, orgId, group,
}: { visible: boolean; onClose: () => void; orgId: string; group: ContributionGroup }) {
  const C   = useColors();
  const add = useAddMember(orgId, group.id);

  const [selectedUser, setSelectedUser] = useState<UserSearchResult | null>(null);
  const [name, setName]   = useState('');
  const [phone, setPhone] = useState('');
  const [mode, setMode]   = useState<'search' | 'external'>('search');

  async function handleAdd() {
    const memberName = selectedUser?.full_name ?? name.trim();
    if (!memberName) { Alert.alert('Requis', 'Renseignez un nom ou sélectionnez un utilisateur.'); return; }

    try {
      await add.mutateAsync({
        name:   memberName,
        phone:  (selectedUser?.phone ?? phone.trim()) || undefined,
        email:  selectedUser?.email,
      });
      onClose();
      setSelectedUser(null); setName(''); setPhone(''); setMode('search');
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView withKeyboard>
        <View style={[s.modalHeader, { borderBottomColor: C.border }]}>
          <TouchableOpacity onPress={onClose}><Ionicons name="chevron-back" size={24} color={C.accent} /></TouchableOpacity>
          <ThemedText style={[s.modalTitle, { color: C.text }]}>Ajouter un membre</ThemedText>
          <View style={{ width: 24 }} />
        </View>

        <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
          {/* Mode selector */}
          <View style={s.modeSwitcher}>
            {([['search', 'Rechercher dans l\'app', 'search-outline'],
               ['external', 'Membre externe', 'person-add-outline']] as const).map(([m, label, icon]) => (
              <TouchableOpacity key={m} activeOpacity={0.75} style={{ flex: 1 }}
                onPress={() => { setMode(m); setSelectedUser(null); }}>
                <View style={[s.modeChip, {
                  backgroundColor: mode === m ? C.accent + '15' : C.surface,
                  borderColor: mode === m ? C.accent : C.border,
                }]}>
                  <Ionicons name={icon} size={15} color={mode === m ? C.accent : C.textSecondary} />
                  <ThemedText style={{ fontSize: 12, color: mode === m ? C.accent : C.textSecondary, fontWeight: '600', flexShrink: 1 }}>
                    {label}
                  </ThemedText>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          {/* Search mode */}
          {mode === 'search' && (
            <>
              <View style={{ gap: 6 }}>
                <ThemedText type="small" style={{ color: C.textSecondary }}>Rechercher un utilisateur FolioApp</ThemedText>
                <UserSearchInput selected={selectedUser} onSelect={setSelectedUser} />
              </View>

              {selectedUser && (
                <View style={[s.inviteInfo, { backgroundColor: C.success + '10', borderColor: C.success + '30' }]}>
                  <Ionicons name="notifications-outline" size={16} color={C.success} />
                  <ThemedText style={{ flex: 1, fontSize: 12, color: C.success, lineHeight: 18 }}>
                    {selectedUser.full_name} recevra une notification in-app et pourra accepter l'invitation depuis son application.
                  </ThemedText>
                </View>
              )}
            </>
          )}

          {/* External member mode */}
          {mode === 'external' && (
            <>
              <AuthInput label="Nom complet" placeholder="Jean Dupont" value={name} onChangeText={setName} autoCapitalize="words" />
              <AuthInput label="Téléphone (optionnel)" placeholder="+237 690 000 000" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              <View style={[s.inviteInfo, { backgroundColor: C.info + '10', borderColor: C.info + '30' }]}>
                <Ionicons name="information-circle-outline" size={16} color={C.info} />
                <ThemedText style={{ flex: 1, fontSize: 12, color: C.info, lineHeight: 18 }}>
                  Ce membre n'a pas de compte FolioApp. L'admin gère ses paiements manuellement. Il peut créer un compte plus tard et sera automatiquement lié.
                </ThemedText>
              </View>
            </>
          )}

          <AuthButton
            title={mode === 'search' && selectedUser ? `Inviter ${selectedUser.full_name}` : 'Ajouter le membre'}
            onPress={handleAdd}
            loading={add.isPending}
          />
        </ScrollView>
      </ModalView>
    </Modal>
  );
}

// ─── Create group modal ───────────────────────────────────────────────────────

function CreateGroupModal({ visible, onClose, orgId }: { visible: boolean; onClose: () => void; orgId: string }) {
  const C      = useColors();
  const create = useCreateContribution(orgId);
  const [name, setName]     = useState('');
  const [type, setType]     = useState<'cotisation' | 'tontine'>('cotisation');
  const [amount, setAmount] = useState('');
  const [currency, setCurr] = useState('XOF');
  const [period, setPeriod] = useState('monthly');

  async function handleCreate() {
    if (!name.trim() || !amount || parseFloat(amount) <= 0) {
      Alert.alert('Champs requis', 'Nom et montant sont obligatoires.');
      return;
    }
    try {
      await create.mutateAsync({
        name: name.trim(), type, currency, period,
        amount: Math.round(parseFloat(amount) * 100),
      });
      onClose(); setName(''); setAmount('');
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView withKeyboard>
        <View style={[s.modalHeader, { borderBottomColor: C.border }]}>
          <TouchableOpacity onPress={onClose}><Ionicons name="chevron-back" size={24} color={C.accent} /></TouchableOpacity>
          <ThemedText style={[s.modalTitle, { color: C.text }]}>Nouveau groupe</ThemedText>
          <View style={{ width: 24 }} />
        </View>
        <ScrollView contentContainerStyle={s.modalBody} keyboardShouldPersistTaps="handled">
          <AuthInput label="Nom du groupe" placeholder="Ex: Tontine des Mamans" value={name} onChangeText={setName} autoCapitalize="words" />

          {/* Type */}
          <View style={s.fieldGroup}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Type</ThemedText>
            {([['cotisation', 'Cotisation', 'people-outline', 'Chaque membre paie périodiquement.'],
               ['tontine', 'Tontine rotative', 'refresh-circle-outline', 'Un membre reçoit le pot chaque cycle.']] as const).map(([v, label, icon, desc]) => (
              <TouchableOpacity key={v} activeOpacity={0.75}
                style={[s.typeOption, { backgroundColor: C.surface, borderColor: type === v ? C.accent : C.border }]}
                onPress={() => setType(v as typeof type)}>
                <View style={[s.typeIcon, { backgroundColor: type === v ? C.accent + '20' : C.borderAlt }]}>
                  <Ionicons name={icon} size={20} color={type === v ? C.accent : C.textSecondary} />
                </View>
                <View style={{ flex: 1 }}>
                  <ThemedText type="smallBold" style={{ color: type === v ? C.accent : C.text }}>{label}</ThemedText>
                  <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>{desc}</ThemedText>
                </View>
                {type === v && <Ionicons name="checkmark-circle" size={20} color={C.accent} />}
              </TouchableOpacity>
            ))}
          </View>

          <AuthInput label={`Cotisation par membre (${currency})`} placeholder="0" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />

          {/* Devise */}
          <View style={s.fieldGroup}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Devise</ThemedText>
            <View style={s.chipRow}>
              {CURRENCIES.map((c) => (
                <TouchableOpacity key={c} activeOpacity={0.75}
                  style={[s.chip, { backgroundColor: C.surface, borderColor: currency === c ? C.accent : C.border }]}
                  onPress={() => setCurr(c)}>
                  <ThemedText type="small" style={{ color: currency === c ? C.accent : C.textSecondary }}>{c}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Période */}
          <View style={s.fieldGroup}>
            <ThemedText type="small" style={{ color: C.textSecondary }}>Période</ThemedText>
            <View style={s.chipRow}>
              {PERIODS.map((p) => (
                <TouchableOpacity key={p.value} activeOpacity={0.75}
                  style={[s.chip, { backgroundColor: period === p.value ? C.accent : C.surface, borderColor: period === p.value ? C.accent : C.border }]}
                  onPress={() => setPeriod(p.value)}>
                  <ThemedText type="small" style={{ color: period === p.value ? C.accentFg : C.textSecondary, fontWeight: '600' }}>{p.label}</ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <AuthButton title="Créer le groupe" onPress={handleCreate} loading={create.isPending} />
        </ScrollView>
      </ModalView>
    </Modal>
  );
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export default function ContributionsScreen() {
  const C = useColors();
  const [showCreate, setShowCreate]           = useState(false);
  const [addMemberGroup, setAddMemberGroup]   = useState<ContributionGroup | null>(null);
  const [refreshing, setRefreshing]           = useState(false);
  const qc = useQueryClient();

  const { data: orgs = [] }     = useOrganisations();
  const { selectedOrgId }       = useOrgStore();
  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];

  const { data: groups = [], isLoading } = useContributions(currentOrg?.id);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await qc.invalidateQueries({ queryKey: ['contributions', currentOrg?.id] });
    setRefreshing(false);
  }, [qc, currentOrg?.id]);

  return (
    <SafeAreaView style={[s.container, { backgroundColor: C.background }]} edges={['top', 'left', 'right']}>
      <View style={[s.header, { borderBottomColor: C.border }]}>
        <ThemedText style={[s.title, { color: C.text }]}>Cotisations</ThemedText>
        {currentOrg && (
          <TouchableOpacity style={[s.addBtn, { backgroundColor: C.accent }]} onPress={() => setShowCreate(true)}>
            <Ionicons name="add" size={18} color={C.accentFg} />
            <ThemedText style={{ color: C.accentFg, fontWeight: '700', fontSize: 14 }}>Nouveau</ThemedText>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        contentContainerStyle={s.list}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} colors={[C.accent]} />}>
        {isLoading && [1, 2].map((i) => (
          <View key={i} style={[s.groupCard, { backgroundColor: C.surface, borderColor: C.border }]}>
            <Skeleton width="50%" height={14} />
            <Skeleton width="70%" height={18} style={{ marginTop: 8 }} />
            <Skeleton width="100%" height={6} borderRadius={3} style={{ marginTop: 16 }} />
          </View>
        ))}

        {!isLoading && groups.length === 0 && (
          <View style={[s.empty, { backgroundColor: C.surface, borderColor: C.border }]}>
            <View style={[s.emptyIcon, { backgroundColor: C.accent + '15' }]}>
              <Ionicons name="people-outline" size={32} color={C.accent} />
            </View>
            <ThemedText type="smallBold" style={{ color: C.text }}>Aucune cotisation</ThemedText>
            <ThemedText type="small" style={{ color: C.textSecondary, textAlign: 'center' }}>
              Créez un groupe de cotisation ou une tontine rotative pour gérer les contributions de vos membres.
            </ThemedText>
          </View>
        )}

        {groups.map((group) => (
          <View key={group.id}>
            <GroupCard group={group} orgId={currentOrg?.id ?? ''} />
            <TouchableOpacity
              style={[s.addMemberBtn, { borderColor: C.accent + '40', backgroundColor: C.accent + '10' }]}
              onPress={() => setAddMemberGroup(group)} activeOpacity={0.75}>
              <Ionicons name="person-add-outline" size={16} color={C.accent} />
              <ThemedText style={{ fontSize: 13, color: C.accent, fontWeight: '600' }}>Ajouter un membre</ThemedText>
            </TouchableOpacity>
          </View>
        ))}
      </ScrollView>

      {currentOrg && (
        <CreateGroupModal visible={showCreate} onClose={() => setShowCreate(false)} orgId={currentOrg.id} />
      )}
      {addMemberGroup && currentOrg && (
        <AddMemberModal
          visible={!!addMemberGroup}
          onClose={() => setAddMemberGroup(null)}
          orgId={currentOrg.id}
          group={addMemberGroup}
        />
      )}
    </SafeAreaView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const s = StyleSheet.create({
  container: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { fontSize: 26, fontWeight: '700' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, borderRadius: 12 },
  list: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two, gap: Spacing.three, paddingBottom: Spacing.five },

  groupCard: { borderRadius: 16, borderWidth: 1, borderTopWidth: 4, padding: Spacing.three, gap: 10 },
  groupHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  typeBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  groupName: { fontSize: 18, fontWeight: '700' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  progressBg: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  membersList: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 8 },
  addMemberBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, padding: 10, borderWidth: 1, borderStyle: 'dashed' },

  memberRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, padding: 10, borderWidth: 1 },
  orderBadge: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  memberActions: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  paidBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  payBtn: { borderRadius: 8, paddingHorizontal: 12, paddingVertical: 5 },
  rxBtn: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1 },

  empty: { borderRadius: 20, padding: Spacing.five, alignItems: 'center', gap: Spacing.two, borderWidth: 1, marginTop: Spacing.three },
  emptyIcon: { width: 64, height: 64, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },

  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.four, paddingVertical: Spacing.three, borderBottomWidth: 1 },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalBody: { padding: Spacing.four, gap: Spacing.three, paddingBottom: Spacing.five },
  fieldGroup: { gap: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 7, borderWidth: 1 },
  typeOption: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, padding: Spacing.three, borderWidth: 1 },
  typeIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },

  // Add member modal
  modeSwitcher: { flexDirection: 'row', gap: Spacing.two },
  modeChip: { borderRadius: 12, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1 },
  inviteInfo: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    borderRadius: 12, padding: 10, borderWidth: 1,
  },
});
