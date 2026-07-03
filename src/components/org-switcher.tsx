import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ModalView } from '@/components/modal-view';
import { useState } from 'react';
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
import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useOrganisations } from '@/hooks/use-organisations';
import { api, getErrorMessage } from '@/lib/api';
import { Organisation, OrganisationType } from '@/lib/types';
import { useOrgStore } from '@/store/organisation.store';

// â"€â"€â"€ Types â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

const ORG_TYPES: { value: OrganisationType; label: string; description: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { value: 'family',      label: 'Famille',      description: 'Gestion financière familiale',          icon: 'home-outline' },
  { value: 'business',    label: 'Entreprise',   description: 'Comptabilité de petite entreprise',     icon: 'business-outline' },
  { value: 'association', label: 'Association',  description: 'Finances associatives et cotisations',  icon: 'people-outline' },
];

const ORG_ICON: Record<OrganisationType, keyof typeof Ionicons.glyphMap> = {
  family:      'home-outline',
  business:    'business-outline',
  association: 'people-outline',
};

// â"€â"€â"€ Create org form â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

function CreateOrgForm({ onSuccess, onCancel }: { onSuccess: () => void; onCancel: () => void }) {
  const C = useColors();
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [type, setType] = useState<OrganisationType>('family');

  const mutation = useMutation({
    mutationFn: async () => {
      const { data } = await api.post('/v1/organisations', { name: name.trim(), type });
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['organisations'] });
      onSuccess();
    },
    onError: (e) => Alert.alert('Erreur', getErrorMessage(e)),
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={s.formBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <TouchableOpacity onPress={onCancel} style={s.backBtn}>
          <Ionicons name="arrow-back" size={20} color={C.textSecondary} />
          <ThemedText type="small" style={{ color: C.textSecondary }}>Retour</ThemedText>
        </TouchableOpacity>

        <View style={{ gap: 4 }}>
          <ThemedText style={[s.formTitle, { color: C.text }]}>Nouvelle organisation</ThemedText>
          <ThemedText type="small" style={{ color: C.textSecondary }}>
            Créez un espace financier pour votre famille, entreprise ou association.
          </ThemedText>
        </View>

        <AuthInput label="Nom" placeholder="Ex: Famille Dupont" value={name} onChangeText={setName} autoCapitalize="words" />

        <View style={{ gap: 8 }}>
          <ThemedText type="small" style={{ color: C.textSecondary }}>Type</ThemedText>
          {ORG_TYPES.map((t) => (
            <TouchableOpacity key={t.value} activeOpacity={0.75}
              style={[s.typeOption, { backgroundColor: C.surface, borderColor: type === t.value ? C.accent : C.border }]}
              onPress={() => setType(t.value)}>
              <View style={[s.typeOptionIcon, { backgroundColor: type === t.value ? C.accent + '20' : C.borderAlt }]}>
                <Ionicons name={t.icon} size={20} color={type === t.value ? C.accent : C.textSecondary} />
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText type="smallBold" style={{ color: type === t.value ? C.accent : C.text }}>{t.label}</ThemedText>
                <ThemedText type="small" style={{ color: C.textSecondary }}>{t.description}</ThemedText>
              </View>
              {type === t.value && <Ionicons name="checkmark-circle" size={20} color={C.accent} />}
            </TouchableOpacity>
          ))}
        </View>

        <AuthButton
          title="Créer l'organisation"
          onPress={() => {
            if (!name.trim()) { Alert.alert('Nom requis', "Veuillez entrer un nom."); return; }
            mutation.mutate();
          }}
          loading={mutation.isPending}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// â"€â"€â"€ Org switcher modal â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

interface OrgSwitcherProps {
  visible: boolean;
  organisations: Organisation[];
  onClose: () => void;
}

export function OrgSwitcher({ visible, organisations, onClose }: OrgSwitcherProps) {
  const C = useColors();
  const qc = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const { selectedOrgId, setSelectedOrgId } = useOrgStore();

  function handleSelect(org: Organisation) {
    setSelectedOrgId(org.id);
    qc.invalidateQueries({ queryKey: ['accounts'] });
    onClose();
  }

  function handleCreated() {
    setShowCreate(false);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalView>
        {showCreate ? (
          <CreateOrgForm onSuccess={handleCreated} onCancel={() => setShowCreate(false)} />
        ) : (
          <>
            <View style={[s.sheetHeader, { borderBottomColor: C.border }]}>
              <ThemedText style={[s.sheetTitle, { color: C.text }]}>Mes organisations</ThemedText>
              <TouchableOpacity onPress={onClose}>
                <Ionicons name="chevron-back" size={24} color={C.accent} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={s.orgList} showsVerticalScrollIndicator={false}>
              {organisations.map((org) => {
                const isSelected = selectedOrgId ? org.id === selectedOrgId : organisations[0]?.id === org.id;
                return (
                  <TouchableOpacity key={org.id} activeOpacity={0.75}
                    style={[s.orgItem, { backgroundColor: C.surface, borderColor: isSelected ? C.accent : C.border }]}
                    onPress={() => handleSelect(org)}>
                    <View style={[s.orgItemIcon, { backgroundColor: isSelected ? C.accent + '20' : C.borderAlt }]}>
                      <Ionicons name={ORG_ICON[org.type] ?? 'business-outline'} size={20}
                        color={isSelected ? C.accent : C.textSecondary} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <ThemedText type="smallBold" style={{ color: isSelected ? C.accent : C.text }}>{org.name}</ThemedText>
                      <ThemedText type="small" style={{ color: C.textSecondary }}>
                        {org.type_label} · {org.my_role_label ?? org.my_role ?? 'Membre'}
                        {org.members_count != null ? ` · ${org.members_count} membre${org.members_count > 1 ? 's' : ''}` : ''}
                      </ThemedText>
                    </View>
                    {isSelected && <Ionicons name="checkmark-circle" size={20} color={C.accent} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <View style={[s.footer, { borderTopColor: C.border }]}>
              <TouchableOpacity style={[s.createBtn, { backgroundColor: C.accent + '15', borderColor: C.accent + '40' }]}
                onPress={() => setShowCreate(true)} activeOpacity={0.8}>
                <Ionicons name="add-circle-outline" size={20} color={C.accent} />
                <ThemedText type="smallBold" style={{ color: C.accent }}>Nouvelle organisation</ThemedText>
              </TouchableOpacity>
            </View>
          </>
        )}
      </ModalView>
    </Modal>
  );
}

// ─── Self-contained button that opens the modal ───────────────────────────────

export function OrgSwitcherButton() {
  const C = useColors();
  const [visible, setVisible] = useState(false);
  const { data: orgs = [] }   = useOrganisations();
  const { selectedOrgId }     = useOrgStore();
  const currentOrg = orgs.find((o) => o.id === selectedOrgId) ?? orgs[0];

  if (!currentOrg) return null;

  return (
    <>
      <TouchableOpacity
        style={[s.pill, { backgroundColor: C.surface, borderColor: C.border }]}
        onPress={() => setVisible(true)}
        activeOpacity={0.75}>
        <Ionicons name={ORG_ICON[currentOrg.type]} size={12} color={C.accent} />
        <ThemedText style={{ fontSize: 12, color: C.textSecondary, fontWeight: '600' }} numberOfLines={1}>
          {currentOrg.name}
        </ThemedText>
        <Ionicons name="chevron-down-outline" size={12} color={C.textSecondary} />
      </TouchableOpacity>

      <OrgSwitcher visible={visible} organisations={orgs} onClose={() => setVisible(false)} />
    </>
  );
}

// â"€â"€â"€ Static layout styles â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€â"€

const s = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4 },
  sheet: { flex: 1, paddingHorizontal: Spacing.four },
  sheetHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: Spacing.three, borderBottomWidth: 1, marginBottom: Spacing.two,
  },
  sheetTitle: { fontSize: 20, fontWeight: '700' },

  orgList: { gap: Spacing.two, paddingBottom: Spacing.four },
  orgItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderRadius: 16, padding: Spacing.three, borderWidth: 1 },
  orgItemIcon: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },

  footer: { paddingVertical: Spacing.three, borderTopWidth: 1 },
  createBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.two,
    borderRadius: 14, paddingVertical: 14, borderWidth: 1,
  },

  // Create form
  formBody: { gap: Spacing.three, paddingVertical: Spacing.three },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  formTitle: { fontSize: 20, fontWeight: '700' },
  typeOption: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, borderRadius: 14, padding: Spacing.three, borderWidth: 1 },
  typeOptionIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});

