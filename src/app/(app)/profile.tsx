import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ThemedText } from '@/components/themed-text';
import {
  Accent,
  AppBackground,
  BottomTabInset,
  CardBackground,
  CardBorder,
  Spacing,
} from '@/constants/theme';
import {
  useConfirmTwoFactor,
  useCurrentUser,
  useDisableTwoFactor,
  useEnableTwoFactor,
} from '@/hooks/use-auth-user';
import { api, getErrorMessage } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { AppLanguage, AppTheme, useSettingsStore } from '@/store/settings.store';

// â”€â”€â”€ Sub-modals â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function LanguageModal({
  visible,
  current,
  onSelect,
  onClose,
}: {
  visible: boolean;
  current: AppLanguage;
  onSelect: (l: AppLanguage) => void;
  onClose: () => void;
}) {
  const opts: { value: AppLanguage; label: string; native: string }[] = [
    { value: 'fr', label: 'Français', native: 'Français' },
    { value: 'en', label: 'English', native: 'English' },
  ];
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.sheetHeaderRow}>
          <ThemedText style={styles.sheetTitle}>Langue</ThemedText>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color="#888896" /></TouchableOpacity>
        </View>
        <View style={styles.optionList}>
          {opts.map((o) => (
            <TouchableOpacity
              key={o.value}
              style={[styles.optionItem, current === o.value && styles.optionItemActive]}
              onPress={() => { onSelect(o.value); onClose(); }}
              activeOpacity={0.75}>
              <ThemedText style={styles.optionLabel}>{o.native}</ThemedText>
              {current === o.value && <Ionicons name="checkmark-circle" size={20} color={Accent} />}
            </TouchableOpacity>
          ))}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function ThemeModal({
  visible,
  current,
  onSelect,
  onClose,
}: {
  visible: boolean;
  current: AppTheme;
  onSelect: (t: AppTheme) => void;
  onClose: () => void;
}) {
  const opts: { value: AppTheme; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { value: 'dark', label: 'Sombre', icon: 'moon-outline' },
    { value: 'light', label: 'Clair', icon: 'sunny-outline' },
    { value: 'system', label: 'Automatique (système)', icon: 'contrast-outline' },
  ];
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.sheet}>
        <View style={styles.sheetHeaderRow}>
          <ThemedText style={styles.sheetTitle}>Thème</ThemedText>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color="#888896" /></TouchableOpacity>
        </View>
        <View style={styles.optionList}>
          {opts.map((o) => (
            <TouchableOpacity
              key={o.value}
              style={[styles.optionItem, current === o.value && styles.optionItemActive]}
              onPress={() => { onSelect(o.value); onClose(); }}
              activeOpacity={0.75}>
              <View style={styles.optionLeft}>
                <View style={[styles.optionIcon, { backgroundColor: current === o.value ? Accent + '20' : '#252528' }]}>
                  <Ionicons name={o.icon} size={18} color={current === o.value ? Accent : '#888896'} />
                </View>
                <ThemedText style={styles.optionLabel}>{o.label}</ThemedText>
              </View>
              {current === o.value && <Ionicons name="checkmark-circle" size={20} color={Accent} />}
            </TouchableOpacity>
          ))}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

function TwoFactorModal({
  visible,
  isEnabled,
  onClose,
}: {
  visible: boolean;
  isEnabled: boolean;
  onClose: () => void;
}) {
  const [step, setStep] = useState<'info' | 'setup' | 'disable'>('info');
  const [code, setCode] = useState('');
  const [secret, setSecret] = useState('');
  const [otpUrl, setOtpUrl] = useState('');

  const enable = useEnableTwoFactor();
  const confirm = useConfirmTwoFactor();
  const disable = useDisableTwoFactor();

  function reset() { setStep('info'); setCode(''); setSecret(''); setOtpUrl(''); }

  async function handleEnable() {
    try {
      const res = await enable.mutateAsync();
      setSecret(res.secret);
      setOtpUrl(res.qr_code_url);
      setStep('setup');
    } catch (e) { Alert.alert('Erreur', getErrorMessage(e)); }
  }

  async function handleConfirm() {
    if (code.length < 6) return;
    try {
      await confirm.mutateAsync(code);
      Alert.alert('2FA activée', 'L\'authentification à deux facteurs est maintenant activée.');
      reset(); onClose();
    } catch (e) { Alert.alert('Code invalide', getErrorMessage(e)); }
  }

  async function handleDisable() {
    if (code.length < 6) return;
    try {
      await disable.mutateAsync(code);
      Alert.alert('2FA désactivée', 'L\'authentification à deux facteurs a été désactivée.');
      reset(); onClose();
    } catch (e) { Alert.alert('Code invalide', getErrorMessage(e)); }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={() => { reset(); onClose(); }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <SafeAreaView style={styles.sheet}>
          <View style={styles.sheetHeaderRow}>
            <TouchableOpacity onPress={() => { if (step !== 'info') { setStep('info'); } else { reset(); onClose(); } }}>
              <Ionicons name={step !== 'info' ? 'arrow-back' : 'close'} size={22} color="#888896" />
            </TouchableOpacity>
            <ThemedText style={styles.sheetTitle}>Auth. 2 facteurs</ThemedText>
            <View style={{ width: 22 }} />
          </View>

          <ScrollView contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
            {/* Step: info */}
            {step === 'info' && (
              <View style={{ gap: Spacing.three }}>
                <View style={styles.twoFaIconWrap}>
                  <Ionicons name={isEnabled ? 'shield-checkmark' : 'shield-outline'} size={40}
                    color={isEnabled ? '#22C55E' : Accent} />
                </View>
                <ThemedText style={styles.twoFaStatus}>
                  {isEnabled ? '2FA activée' : '2FA désactivée'}
                </ThemedText>
                <ThemedText style={[styles.dimText, { textAlign: 'center', lineHeight: 22 }]}>
                  {isEnabled
                    ? 'Votre compte est protégé par une application d\'authentification (Google Authenticator, Authy, etc.).'
                    : 'Ajoutez une couche de sécurité supplémentaire à votre compte. Un code sera demandé à chaque connexion.'}
                </ThemedText>

                {isEnabled ? (
                  <AuthButton title="Désactiver la 2FA" variant="ghost"
                    onPress={() => { setStep('disable'); setCode(''); }} />
                ) : (
                  <AuthButton title="Activer la 2FA" onPress={handleEnable} loading={enable.isPending} />
                )}
              </View>
            )}

            {/* Step: setup (after enable) */}
            {step === 'setup' && (
              <View style={{ gap: Spacing.three }}>
                <ThemedText style={styles.twoFaStep}>Étape 1 — Configurez votre application</ThemedText>
                <ThemedText style={styles.dimText}>
                  Ouvrez Google Authenticator, Authy ou une autre app TOTP, puis ajoutez un nouveau compte en entrant la clé manuellement.
                </ThemedText>

                <View style={styles.secretBox}>
                  <ThemedText style={styles.secretLabel}>Clé secrète</ThemedText>
                  <ThemedText style={styles.secretValue} selectable>{secret}</ThemedText>
                </View>

                <View style={styles.dividerRow}>
                  <View style={styles.dividerLine} />
                  <ThemedText style={styles.dimText}>Étape 2 — Entrez le code</ThemedText>
                  <View style={styles.dividerLine} />
                </View>

                <AuthInput label="Code TOTP (6 chiffres)" placeholder="123456" value={code}
                  onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
                <AuthButton title="Confirmer et activer" onPress={handleConfirm} loading={confirm.isPending} />
              </View>
            )}

            {/* Step: disable */}
            {step === 'disable' && (
              <View style={{ gap: Spacing.three }}>
                <ThemedText style={styles.twoFaStep}>Désactiver la 2FA</ThemedText>
                <ThemedText style={styles.dimText}>
                  Entrez le code à 6 chiffres de votre application d\'authentification pour confirmer.
                </ThemedText>
                <AuthInput label="Code TOTP" placeholder="123456" value={code}
                  onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
                <AuthButton title="Désactiver" variant="ghost" onPress={handleDisable} loading={disable.isPending} />
              </View>
            )}
          </ScrollView>
        </SafeAreaView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// â”€â”€â”€ Profile row component â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function ProfileRow({
  icon,
  label,
  value,
  onPress,
  danger,
  right,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  right?: React.ReactNode;
}) {
  return (
    <TouchableOpacity
      style={styles.profileRow}
      onPress={onPress}
      activeOpacity={onPress ? 0.7 : 1}
      disabled={!onPress && !right}>
      <View style={[styles.profileRowIcon, danger && { backgroundColor: '#FF4D4D20' }]}>
        <Ionicons name={icon} size={18} color={danger ? '#FF4D4D' : '#888896'} />
      </View>
      <View style={{ flex: 1 }}>
        <ThemedText style={[styles.profileRowLabel, danger && { color: '#FF4D4D' }]}>
          {label}
        </ThemedText>
      </View>
      {right ?? (
        <>
          {value && <ThemedText style={styles.profileRowValue}>{value}</ThemedText>}
          {onPress && <Ionicons name="chevron-forward" size={16} color="#555560" />}
        </>
      )}
    </TouchableOpacity>
  );
}

function SectionCard({ children }: { children: React.ReactNode }) {
  return <View style={styles.sectionCard}>{children}</View>;
}

function Divider() {
  return <View style={styles.rowDivider} />;
}

// â”€â”€â”€ Screen â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function ProfileScreen() {
  const signOut = useAuthStore((s) => s.signOut);
  const user = useAuthStore((s) => s.user);
  const { language, theme, setLanguage, setTheme } = useSettingsStore();

  const { data: freshUser, isLoading } = useCurrentUser();
  const displayUser = freshUser ?? user;

  const [showLang, setShowLang] = useState(false);
  const [showTheme, setShowTheme] = useState(false);
  const [show2FA, setShow2FA] = useState(false);

  const emailVerified = !!displayUser?.email_verified_at;
  const twoFaEnabled = displayUser?.two_factor_enabled ?? false;
  const initials = `${displayUser?.first_name?.[0] ?? ''}${displayUser?.last_name?.[0] ?? ''}`.toUpperCase() || '?';

  const LANG_LABEL: Record<AppLanguage, string> = { fr: 'Français', en: 'English' };
  const THEME_LABEL: Record<AppTheme, string> = { dark: 'Sombre', light: 'Clair', system: 'Système' };

  async function handleLogout() {
    Alert.alert('Déconnexion', 'Es-tu sûr de vouloir te déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Déconnecter',
        style: 'destructive',
        onPress: async () => {
          try { await api.post('/v1/auth/logout'); } catch {}
          await signOut();
          router.replace('/(auth)');
        },
      },
    ]);
  }

  async function handleResendVerification() {
    try {
      await api.post('/v1/auth/email/resend');
      Alert.alert('Email envoyé', 'Un nouveau code de vérification a été envoyé.');
    } catch (e) {
      Alert.alert('Erreur', getErrorMessage(e));
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: BottomTabInset + Spacing.four }]}
        showsVerticalScrollIndicator={false}>

        {/* Avatar + User info */}
        <View style={styles.avatarSection}>
          <View style={styles.avatarWrap}>
            <View style={styles.avatarCircle}>
              <ThemedText style={styles.avatarText}>{initials}</ThemedText>
            </View>
          </View>

          <ThemedText style={styles.displayName}>
            {displayUser?.full_name ?? '—'}
          </ThemedText>
          <ThemedText style={styles.displayEmail}>{displayUser?.email ?? '—'}</ThemedText>

          {!emailVerified && (
            <TouchableOpacity style={styles.verifyBanner} onPress={handleResendVerification}>
              <Ionicons name="warning-outline" size={14} color="#F59E0B" />
              <ThemedText style={styles.verifyBannerText}>
                Email non vérifié · Renvoyer le code
              </ThemedText>
            </TouchableOpacity>
          )}

          {emailVerified && (
            <View style={styles.verifiedBadge}>
              <Ionicons name="checkmark-circle" size={14} color="#22C55E" />
              <ThemedText style={styles.verifiedBadgeText}>Email vérifié</ThemedText>
            </View>
          )}
        </View>

        {/* Info compte */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>COMPTE</ThemedText>
          <SectionCard>
            <ProfileRow icon="person-outline" label="Prénom" value={displayUser?.first_name ?? '—'} />
            <Divider />
            <ProfileRow icon="person-outline" label="Nom" value={displayUser?.last_name ?? '—'} />
            <Divider />
            <ProfileRow icon="call-outline" label="Téléphone" value={displayUser?.phone ?? 'Non renseigné'} />
            <Divider />
            <ProfileRow
              icon="earth-outline"
              label="Langue serveur"
              value={displayUser?.locale === 'fr' ? 'Français' : 'English'}
            />
          </SectionCard>
        </View>

        {/* Préférences */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>PRÉFÉRENCES</ThemedText>
          <SectionCard>
            <ProfileRow
              icon="language-outline"
              label="Langue"
              value={LANG_LABEL[language]}
              onPress={() => setShowLang(true)}
            />
            <Divider />
            <ProfileRow
              icon="contrast-outline"
              label="Thème"
              value={THEME_LABEL[theme]}
              onPress={() => setShowTheme(true)}
            />
          </SectionCard>
        </View>

        {/* Sécurité */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>SÉCURITÉ</ThemedText>
          <SectionCard>
            <ProfileRow
              icon="lock-closed-outline"
              label="Changer le mot de passe"
              onPress={() => router.push('/(auth)/forgot-password')}
            />
            <Divider />
            <ProfileRow
              icon={twoFaEnabled ? 'shield-checkmark-outline' : 'shield-outline'}
              label="Auth. 2 facteurs"
              onPress={() => setShow2FA(true)}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ThemedText style={twoFaEnabled ? styles.enabledText : styles.disabledText}>
                    {twoFaEnabled ? 'Activée' : 'Désactivée'}
                  </ThemedText>
                  <Ionicons name="chevron-forward" size={16} color="#555560" />
                </View>
              }
            />
          </SectionCard>
        </View>

        {/* Organisations */}
        <View style={styles.section}>
          <ThemedText style={styles.sectionLabel}>ORGANISATIONS</ThemedText>
          <SectionCard>
            <ProfileRow
              icon="business-outline"
              label="Mes organisations"
              onPress={() => router.push('/(app)/')}
            />
          </SectionCard>
        </View>

        {/* Déconnexion */}
        <View style={styles.section}>
          <SectionCard>
            <ProfileRow icon="log-out-outline" label="Se déconnecter" onPress={handleLogout} danger />
          </SectionCard>
        </View>

        <ThemedText style={styles.version}>FolioApp v1.0.0</ThemedText>
      </ScrollView>

      <LanguageModal visible={showLang} current={language} onSelect={setLanguage} onClose={() => setShowLang(false)} />
      <ThemeModal visible={showTheme} current={theme} onSelect={setTheme} onClose={() => setShowTheme(false)} />
      <TwoFactorModal visible={show2FA} isEnabled={twoFaEnabled} onClose={() => setShow2FA(false)} />
    </SafeAreaView>
  );
}

// â”€â”€â”€ Styles â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppBackground },
  scroll: { paddingHorizontal: Spacing.four, gap: Spacing.three, paddingTop: Spacing.two },

  // Avatar section
  avatarSection: { alignItems: 'center', gap: Spacing.two, paddingVertical: Spacing.three },
  avatarWrap: { position: 'relative' },
  avatarCircle: {
    width: 84, height: 84, borderRadius: 42,
    backgroundColor: Accent, alignItems: 'center', justifyContent: 'center',
    borderWidth: 3, borderColor: CardBackground,
  },
  avatarText: { color: '#0D0D0F', fontWeight: '700', fontSize: 34 },
  displayName: { fontSize: 22, fontWeight: '700', color: '#FFFFFF' },
  displayEmail: { fontSize: 14, color: '#888896' },

  verifyBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: '#F59E0B20', paddingHorizontal: 14, paddingVertical: 7,
    borderRadius: 20, borderWidth: 1, borderColor: '#F59E0B60',
  },
  verifyBannerText: { fontSize: 13, color: '#F59E0B', fontWeight: '500' },
  verifiedBadge: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  verifiedBadgeText: { fontSize: 13, color: '#22C55E', fontWeight: '500' },

  // Sections
  section: { gap: 8 },
  sectionLabel: { fontSize: 11, color: '#555560', fontWeight: '600', letterSpacing: 1, paddingLeft: 4 },
  sectionCard: {
    backgroundColor: CardBackground, borderRadius: 16,
    borderWidth: 1, borderColor: CardBorder, overflow: 'hidden',
  },

  // Rows
  profileRow: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.two,
    paddingHorizontal: Spacing.three, paddingVertical: 14,
  },
  profileRowIcon: {
    width: 34, height: 34, borderRadius: 10,
    backgroundColor: '#252528', alignItems: 'center', justifyContent: 'center',
  },
  profileRowLabel: { color: '#FFFFFF', fontSize: 15 },
  profileRowValue: { fontSize: 14, color: '#888896', marginRight: 4 },
  rowDivider: { height: 1, backgroundColor: '#252528', marginLeft: 34 + Spacing.two + Spacing.three },

  // Misc
  enabledText: { fontSize: 13, color: '#22C55E', fontWeight: '500' },
  disabledText: { fontSize: 13, color: '#888896', fontWeight: '500' },
  version: { textAlign: 'center', fontSize: 12, color: '#333338', paddingVertical: Spacing.two },

  // Sheets
  sheet: { flex: 1, backgroundColor: AppBackground, paddingHorizontal: Spacing.four },
  sheetHeaderRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: Spacing.three, borderBottomWidth: 1, borderBottomColor: CardBorder, marginBottom: Spacing.three,
  },
  sheetTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  sheetContent: { paddingVertical: Spacing.three, gap: Spacing.three },

  optionList: { gap: Spacing.two },
  optionItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: CardBackground, borderRadius: 14, padding: Spacing.three,
    borderWidth: 1, borderColor: CardBorder,
  },
  optionItemActive: { borderColor: Accent },
  optionLeft: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  optionIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  optionLabel: { color: '#FFFFFF', fontSize: 16, fontWeight: '500' },

  // 2FA
  twoFaIconWrap: {
    alignSelf: 'center', width: 80, height: 80, borderRadius: 24,
    backgroundColor: CardBackground, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: CardBorder,
  },
  twoFaStatus: { textAlign: 'center', fontSize: 20, fontWeight: '700', color: '#FFFFFF' },
  twoFaStep: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  secretBox: {
    backgroundColor: '#111115', borderRadius: 14, padding: Spacing.three,
    borderWidth: 1, borderColor: CardBorder, gap: 6,
  },
  secretLabel: { fontSize: 11, color: '#888896', fontWeight: '600', letterSpacing: 1 },
  secretValue: { fontSize: 16, fontWeight: '700', color: Accent, letterSpacing: 2, fontFamily: 'monospace' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dividerLine: { flex: 1, height: 1, backgroundColor: CardBorder },

  dimText: { color: '#888896', fontSize: 14 },
});

