import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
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
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { BottomTabInset, Spacing } from '@/constants/theme';
import {
  useConfirmTwoFactor,
  useCurrentUser,
  useDisableTwoFactor,
  useEnableTwoFactor,
  useUpdateProfile,
} from '@/hooks/use-auth-user';
import { useColors } from '@/hooks/use-colors';
import { useTranslation } from '@/lib/i18n';
import { api, getErrorMessage, getStorageUrl } from '@/lib/api';
import { useAuthStore } from '@/store/auth.store';
import { AppLanguage, AppTheme, useSettingsStore } from '@/store/settings.store';

// â”€â”€â”€ Avatar picker â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

async function pickAvatar(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Permission requise', 'Autorisez l\'accès à vos photos.');
    return null;
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.6,
    base64: true,
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  const mime = asset.mimeType ?? 'image/jpeg';
  return `data:${mime};base64,${asset.base64}`;
}

// â”€â”€â”€ Profile edit modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function EditProfileModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTranslation();
  const C = useColors();
  const user = useAuthStore((s) => s.user);
  const update = useUpdateProfile();

  const [firstName, setFirstName] = useState(user?.first_name ?? '');
  const [lastName, setLastName]   = useState(user?.last_name ?? '');
  const [phone, setPhone]         = useState(user?.phone ?? '');
  const [avatarUri, setAvatarUri]     = useState<string | null>(null);
  const [avatarLoading, setAvatarLoading] = useState(false);

  const avatarSrc = avatarUri ?? (user?.avatar ? { uri: user?.avatar } : null);
  const initials  = `${firstName[0] ?? ''}${lastName[0] ?? ''}`.toUpperCase() || '?';

  async function handlePickAvatar() {
    setAvatarLoading(true);
    const base64 = await pickAvatar();
    if (base64) {
      setAvatarUri(base64);
      // Sauvegarde immédiate de la photo sans attendre le formulaire
      try {
        await update.mutateAsync({ avatar: base64 });
      } catch (e) {
        Alert.alert(t('error'), getErrorMessage(e));
        setAvatarUri(null);
      }
    }
    setAvatarLoading(false);
  }

  async function handleSave() {
    try {
      await update.mutateAsync({
        first_name: firstName.trim() || undefined,
        last_name:  lastName.trim() || undefined,
        phone:      phone.trim() || null,
      });
      Alert.alert(t('success'), 'Profil mis à jour.');
      onClose();
    } catch (e) {
      Alert.alert(t('error'), getErrorMessage(e));
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} style={[styles.sheet, { flex: 1, backgroundColor: C.background }]}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>

          <View style={[styles.sheetHeader, { borderBottomColor: C.border }]}>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={C.textSecondary} />
            </TouchableOpacity>
            <ThemedText style={[styles.sheetTitle, { color: C.text }]}>{t('edit_profile')}</ThemedText>
            <TouchableOpacity onPress={handleSave} disabled={update.isPending}>
              <ThemedText style={{ color: C.accent, fontWeight: '700' }}>
                {update.isPending ? '...' : t('save')}
              </ThemedText>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">

            {/* Avatar */}
            <TouchableOpacity style={styles.avatarEditWrap} onPress={handlePickAvatar} activeOpacity={0.8}>
              {avatarSrc ? (
                <Image source={avatarSrc} style={styles.avatarEditImg} contentFit="cover" />
              ) : (
                <View style={[styles.avatarEditCircle, { backgroundColor: C.accent }]}>
                  <ThemedText style={[styles.avatarInitials, { color: C.accentFg }]}>{initials}</ThemedText>
                </View>
              )}
              <View style={[styles.avatarEditBadge, { backgroundColor: C.accent }]}>
                <Ionicons name={avatarLoading ? 'hourglass-outline' : 'camera'} size={16} color={C.accentFg} />
              </View>
            </TouchableOpacity>

            <AuthInput label={t('first_name')} value={firstName} onChangeText={setFirstName}
              autoCapitalize="words" placeholder="Jean" />
            <AuthInput label={t('last_name')} value={lastName} onChangeText={setLastName}
              autoCapitalize="words" placeholder="Dupont" />
            <AuthInput label={t('phone')} value={phone} onChangeText={setPhone}
              keyboardType="phone-pad" placeholder="+237 690 000 000" />

            <AuthButton title={t('save')} onPress={handleSave} loading={update.isPending} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

// â”€â”€â”€ Language modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function LanguageModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTranslation();
  const C = useColors();
  const { language, setLanguage } = useSettingsStore();

  const opts: { v: AppLanguage; label: string }[] = [
    { v: 'fr', label: 'Français' },
    { v: 'en', label: 'English' },
  ];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} style={[styles.sheet, { backgroundColor: C.background }]}>
        <View style={[styles.sheetHeader, { borderBottomColor: C.border }]}>
          <View style={{ width: 22 }} />
          <ThemedText style={[styles.sheetTitle, { color: C.text }]}>{t('language')}</ThemedText>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={C.textSecondary} /></TouchableOpacity>
        </View>
        <View style={[styles.sheetBody, { gap: 10 }]}>
          {opts.map((o) => (
            <TouchableOpacity key={o.v} activeOpacity={0.75}
              style={[styles.optionRow, { backgroundColor: C.surface, borderColor: language === o.v ? C.accent : C.border }]}
              onPress={() => { setLanguage(o.v); onClose(); }}>
              <ThemedText style={[styles.optionLabel, { color: C.text }]}>{o.label}</ThemedText>
              {language === o.v && <Ionicons name="checkmark-circle" size={20} color={C.accent} />}
            </TouchableOpacity>
          ))}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

// â”€â”€â”€ Theme modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function ThemeModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useTranslation();
  const C = useColors();
  const { theme, setTheme } = useSettingsStore();

  const opts: { v: AppTheme; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { v: 'dark',   label: t('dark'),   icon: 'moon-outline' },
    { v: 'light',  label: t('light'),  icon: 'sunny-outline' },
    { v: 'system', label: t('system'), icon: 'contrast-outline' },
  ];

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView edges={['top', 'bottom']} style={[styles.sheet, { backgroundColor: C.background }]}>
        <View style={[styles.sheetHeader, { borderBottomColor: C.border }]}>
          <View style={{ width: 22 }} />
          <ThemedText style={[styles.sheetTitle, { color: C.text }]}>{t('theme')}</ThemedText>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={22} color={C.textSecondary} /></TouchableOpacity>
        </View>
        <View style={[styles.sheetBody, { gap: 10 }]}>
          {opts.map((o) => (
            <TouchableOpacity key={o.v} activeOpacity={0.75}
              style={[styles.optionRow, { backgroundColor: C.surface, borderColor: theme === o.v ? C.accent : C.border }]}
              onPress={() => { setTheme(o.v); onClose(); }}>
              <View style={styles.optionLeft}>
                <View style={[styles.optionIcon, { backgroundColor: theme === o.v ? C.accent + '22' : C.borderAlt }]}>
                  <Ionicons name={o.icon} size={18} color={theme === o.v ? C.accent : C.textSecondary} />
                </View>
                <ThemedText style={[styles.optionLabel, { color: C.text }]}>{o.label}</ThemedText>
              </View>
              {theme === o.v && <Ionicons name="checkmark-circle" size={20} color={C.accent} />}
            </TouchableOpacity>
          ))}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

// â”€â”€â”€ 2FA modal â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function TwoFAModal({ visible, isEnabled, onClose }: { visible: boolean; isEnabled: boolean; onClose: () => void }) {
  const t = useTranslation();
  const C = useColors();
  const [step, setStep] = useState<'info' | 'setup' | 'disable'>('info');
  const [code, setCode]     = useState('');
  const [secret, setSecret] = useState('');
  const enable  = useEnableTwoFactor();
  const confirm = useConfirmTwoFactor();
  const disable = useDisableTwoFactor();

  function close() { setStep('info'); setCode(''); setSecret(''); onClose(); }

  async function doEnable() {
    try {
      const r = await enable.mutateAsync();
      setSecret(r.secret);
      setStep('setup');
    } catch (e) { Alert.alert(t('error'), getErrorMessage(e)); }
  }

  async function doConfirm() {
    try {
      await confirm.mutateAsync(code);
      Alert.alert(t('success'), '2FA activée.');
      close();
    } catch (e) { Alert.alert(t('error'), getErrorMessage(e)); }
  }

  async function doDisable() {
    try {
      await disable.mutateAsync(code);
      Alert.alert(t('success'), '2FA désactivée.');
      close();
    } catch (e) { Alert.alert(t('error'), getErrorMessage(e)); }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={close}>
      <SafeAreaView edges={['top', 'bottom']} style={[styles.sheet, { flex: 1, backgroundColor: C.background }]}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <View style={[styles.sheetHeader, { borderBottomColor: C.border }]}>
            <TouchableOpacity onPress={step !== 'info' ? () => setStep('info') : close}>
              <Ionicons name={step !== 'info' ? 'arrow-back' : 'close'} size={22} color={C.textSecondary} />
            </TouchableOpacity>
            <ThemedText style={[styles.sheetTitle, { color: C.text }]}>{t('two_factor')}</ThemedText>
            <View style={{ width: 22 }} />
          </View>

          <ScrollView contentContainerStyle={[styles.sheetBody, { gap: 20 }]} keyboardShouldPersistTaps="handled">
            {step === 'info' && (
              <>
                <View style={[styles.twoFaIcon, { backgroundColor: (isEnabled ? C.success : C.accent) + '18' }]}>
                  <Ionicons name={isEnabled ? 'shield-checkmark' : 'shield-outline'} size={44}
                    color={isEnabled ? C.success : C.accent} />
                </View>
                <ThemedText style={[styles.twoFaTitle, { color: C.text }]}>
                  {isEnabled ? '2FA activée' : '2FA désactivée'}
                </ThemedText>
                <ThemedText style={[styles.dimText, { color: C.textSecondary, textAlign: 'center' }]}>
                  {isEnabled
                    ? 'Votre compte est protégé. Un code TOTP vous sera demandé à chaque connexion.'
                    : 'Ajoutez une seconde couche de sécurité via une application d\'authentification.'}
                </ThemedText>
                {isEnabled
                  ? <AuthButton title="Désactiver la 2FA" variant="ghost" onPress={() => { setCode(''); setStep('disable'); }} />
                  : <AuthButton title="Activer la 2FA" onPress={doEnable} loading={enable.isPending} />
                }
              </>
            )}

            {step === 'setup' && (
              <>
                <ThemedText style={[styles.twoFaTitle, { color: C.text }]}>Configurez votre app</ThemedText>
                <ThemedText style={{ color: C.textSecondary }}>
                  Ouvrez Google Authenticator ou Authy et ajoutez un compte avec la clé ci-dessous.
                </ThemedText>
                <View style={[styles.secretBox, { backgroundColor: C.surfaceAlt, borderColor: C.border }]}>
                  <ThemedText style={[styles.secretLabel, { color: C.textSecondary }]}>CLÉ SECRÈTE</ThemedText>
                  <ThemedText style={[styles.secretValue, { color: C.accent }]} selectable>{secret}</ThemedText>
                </View>
                <AuthInput label="Code TOTP (6 chiffres)" placeholder="123456" value={code}
                  onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
                <AuthButton title="Confirmer et activer" onPress={doConfirm} loading={confirm.isPending} />
              </>
            )}

            {step === 'disable' && (
              <>
                <ThemedText style={[styles.twoFaTitle, { color: C.text }]}>Désactiver la 2FA</ThemedText>
                <ThemedText style={{ color: C.textSecondary }}>
                  Entrez le code de votre application d'authentification pour confirmer.
                </ThemedText>
                <AuthInput label="Code TOTP" placeholder="123456" value={code}
                  onChangeText={setCode} keyboardType="number-pad" maxLength={6} />
                <AuthButton title="Désactiver" variant="ghost" onPress={doDisable} loading={disable.isPending} />
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

// â”€â”€â”€ Settings row / card helpers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

function SettingsRow({
  icon, label, value, onPress, danger, right, C,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string;
  onPress?: () => void;
  danger?: boolean;
  right?: React.ReactNode;
  C: ReturnType<typeof useColors>;
}) {
  return (
    <TouchableOpacity
      style={[styles.settingsRow, { borderBottomColor: C.borderAlt }]}
      onPress={onPress}
      activeOpacity={onPress ? 0.65 : 1}
      disabled={!onPress && !right}>
      <View style={[styles.rowIcon, { backgroundColor: danger ? C.danger + '20' : C.borderAlt }]}>
        <Ionicons name={icon} size={17} color={danger ? C.danger : C.textSecondary} />
      </View>
      <ThemedText style={[styles.rowLabel, { color: danger ? C.danger : C.text }]}>{label}</ThemedText>
      <View style={styles.rowRight}>
        {right ?? (
          <>
            {value && <ThemedText style={[styles.rowValue, { color: C.textSecondary }]}>{value}</ThemedText>}
            {onPress && <Ionicons name="chevron-forward" size={15} color={C.textTertiary} />}
          </>
        )}
      </View>
    </TouchableOpacity>
  );
}

function SettingsCard({ children }: { children: React.ReactNode }) {
  const C = useColors();
  return (
    <View style={[styles.settingsCard, { backgroundColor: C.surface, borderColor: C.border }]}>
      {children}
    </View>
  );
}

// â”€â”€â”€ Screen â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function SettingsScreen() {
  const t = useTranslation();
  const C = useColors();
  const signOut = useAuthStore((s) => s.signOut);
  const user    = useAuthStore((s) => s.user);
  const { language, theme, autoDownloadImages, setAutoDownloadImages } = useSettingsStore();
  const { data: fresh, isLoading } = useCurrentUser();
  const displayUser = fresh ?? user;

  const [showEdit,  setShowEdit]  = useState(false);
  const [showLang,  setShowLang]  = useState(false);
  const [showTheme, setShowTheme] = useState(false);
  const [show2FA,   setShow2FA]   = useState(false);

  const LANG_LABEL:  Record<typeof language, string> = { fr: 'Français', en: 'English' };
  const THEME_LABEL: Record<typeof theme, string>    = { dark: t('dark'), light: t('light'), system: t('system') };

  const emailVerified = !!displayUser?.email_verified_at;
  const twoFaEnabled  = displayUser?.two_factor_enabled ?? false;
  const initials   = `${displayUser?.first_name?.[0] ?? ''}${displayUser?.last_name?.[0] ?? ''}`.toUpperCase() || '?';
  const avatarUrl  = getStorageUrl(displayUser?.avatar);

  async function handleLogout() {
    Alert.alert(t('logout'), t('logout_confirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('logout_confirm_btn'), style: 'destructive',
        onPress: async () => {
          try { await api.post('/v1/auth/logout'); } catch {}
          await signOut();
          router.replace('/(auth)');
        },
      },
    ]);
  }

  async function handleResend() {
    try {
      await api.post('/v1/auth/email/resend');
      Alert.alert(t('success'), 'Email de vérification envoyé.');
    } catch (e) { Alert.alert(t('error'), getErrorMessage(e)); }
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: C.background }]}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: BottomTabInset + Spacing.four }]}
        showsVerticalScrollIndicator={false}>

        {/* Page title */}
        <ThemedText style={[styles.pageTitle, { color: C.text }]}>{t('settings')}</ThemedText>

        {/* Profile card */}
        {isLoading ? (
          <View style={[styles.profileCard, { backgroundColor: C.surface, borderColor: C.border }]}>
            <Skeleton width={72} height={72} borderRadius={36} />
            <View style={{ flex: 1, gap: 8 }}>
              <Skeleton width={140} height={16} />
              <Skeleton width={180} height={12} />
              <Skeleton width={100} height={10} style={{ marginTop: 4 }} />
            </View>
          </View>
        ) : (
          <TouchableOpacity
            style={[styles.profileCard, { backgroundColor: C.surface, borderColor: C.border }]}
            onPress={() => setShowEdit(true)} activeOpacity={0.75}>
            {/* Avatar */}
            <View style={styles.avatarWrap}>
              {avatarUrl ? (
                <Image
                  source={{ uri: avatarUrl }}
                  style={[styles.avatarImg, { backgroundColor: C.surface }]}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.avatarCircle, { backgroundColor: C.accent }]}>
                  <ThemedText style={[styles.avatarInitials, { color: C.accentFg }]}>{initials}</ThemedText>
                </View>
              )}
              <View style={[styles.editBadge, { backgroundColor: C.accent }]}>
                <Ionicons name="pencil" size={10} color={C.accentFg} />
              </View>
            </View>

            <View style={{ flex: 1, gap: 3 }}>
              <ThemedText style={[styles.profileName, { color: C.text }]}>{displayUser?.full_name ?? '—'}</ThemedText>
              <ThemedText style={[styles.profileEmail, { color: C.textSecondary }]}>{displayUser?.email ?? '—'}</ThemedText>
              {emailVerified ? (
                <View style={styles.verifiedRow}>
                  <Ionicons name="checkmark-circle" size={13} color={C.success} />
                  <ThemedText style={[styles.verifiedText, { color: C.success }]}>{t('email_verified')}</ThemedText>
                </View>
              ) : (
                <TouchableOpacity style={styles.verifyRow} onPress={handleResend}>
                  <Ionicons name="warning-outline" size={13} color={C.warning} />
                  <ThemedText style={[styles.verifiedText, { color: C.warning }]}>
                    {t('email_not_verified')} · {t('resend_code')}
                  </ThemedText>
                </TouchableOpacity>
              )}
            </View>
            <Ionicons name="chevron-forward" size={18} color={C.textTertiary} />
          </TouchableOpacity>
        )}

        {/* Apparence */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: C.textTertiary }]}>{t('appearance').toUpperCase()}</ThemedText>
          <SettingsCard>
            <SettingsRow C={C} icon="contrast-outline" label={t('theme')} value={THEME_LABEL[theme]} onPress={() => setShowTheme(true)} />
            <SettingsRow C={C} icon="language-outline" label={t('language')} value={LANG_LABEL[language]} onPress={() => setShowLang(true)} />
          </SettingsCard>
        </View>

        {/* Chat */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: C.textTertiary }]}>CHAT</ThemedText>
          <SettingsCard>
            <SettingsRow
              C={C}
              icon="image-outline"
              label="Téléchargement auto des images"
              right={
                <Switch
                  value={autoDownloadImages}
                  onValueChange={setAutoDownloadImages}
                  trackColor={{ true: C.accent }}
                />
              }
            />
          </SettingsCard>
        </View>

        {/* Sécurité */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: C.textTertiary }]}>{t('security').toUpperCase()}</ThemedText>
          <SettingsCard>
            <SettingsRow C={C} icon="lock-closed-outline" label={t('change_password')}
              onPress={() => router.push('/(auth)/forgot-password')} />
            <SettingsRow C={C} icon={twoFaEnabled ? 'shield-checkmark-outline' : 'shield-outline'}
              label={t('two_factor')} onPress={() => setShow2FA(true)}
              right={
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <ThemedText style={{ color: twoFaEnabled ? C.success : C.textSecondary, fontSize: 13 }}>
                    {twoFaEnabled ? t('enabled') : t('disabled')}
                  </ThemedText>
                  <Ionicons name="chevron-forward" size={15} color={C.textTertiary} />
                </View>
              }
            />
          </SettingsCard>
        </View>

        {/* Compte */}
        <View style={styles.section}>
          <ThemedText style={[styles.sectionLabel, { color: C.textTertiary }]}>{t('account').toUpperCase()}</ThemedText>
          <SettingsCard>
            <SettingsRow C={C} icon="information-circle-outline" label="Version" value="1.0.0" />
            <SettingsRow C={C} icon="log-out-outline" label={t('logout')} onPress={handleLogout} danger />
          </SettingsCard>
        </View>
      </ScrollView>

      <EditProfileModal visible={showEdit} onClose={() => setShowEdit(false)} />
      <LanguageModal    visible={showLang} onClose={() => setShowLang(false)} />
      <ThemeModal       visible={showTheme} onClose={() => setShowTheme(false)} />
      <TwoFAModal       visible={show2FA} isEnabled={twoFaEnabled} onClose={() => setShow2FA(false)} />
    </SafeAreaView>
  );
}

// â”€â”€â”€ Styles â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

const styles = StyleSheet.create({
  container: { flex: 1 },
  scroll: { paddingHorizontal: Spacing.four, paddingTop: Spacing.two, gap: Spacing.three },
  pageTitle: { fontSize: 30, fontWeight: '700', letterSpacing: -0.5, marginBottom: 4 },

  profileCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.two,
    borderRadius: 20, padding: Spacing.three,
    borderWidth: 1,
  },
  avatarWrap: { position: 'relative' },
  avatarCircle: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  avatarImg: { width: 72, height: 72, borderRadius: 36 },
  avatarInitials: { fontSize: 28, fontWeight: '700' },
  editBadge: {
    position: 'absolute', bottom: 0, right: 0,
    width: 22, height: 22, borderRadius: 11,
    alignItems: 'center', justifyContent: 'center',
  },
  profileName: { fontSize: 17, fontWeight: '700' },
  profileEmail: { fontSize: 13 },
  verifiedRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  verifyRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  verifiedText: { fontSize: 12, fontWeight: '500' },

  section: { gap: 8 },
  sectionLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.8, paddingLeft: 4 },
  settingsCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  settingsRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: Spacing.three, paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowIcon: { width: 32, height: 32, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { flex: 1, fontSize: 15 },
  rowRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rowValue: { fontSize: 14 },

  // Sheets
  sheet: { flex: 1 },
  sheetHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.four, paddingVertical: Spacing.three,
    borderBottomWidth: 1,
  },
  sheetTitle: { fontSize: 17, fontWeight: '700' },
  sheetBody: { paddingHorizontal: Spacing.four, paddingTop: Spacing.three, paddingBottom: Spacing.five },

  optionRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderRadius: 14, padding: Spacing.three, borderWidth: 1,
  },
  optionLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  optionLabel: { fontSize: 16, fontWeight: '500' },

  // Edit profile
  avatarEditWrap: { alignSelf: 'center', position: 'relative', marginBottom: 8 },
  avatarEditCircle: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center' },
  avatarEditImg: { width: 96, height: 96, borderRadius: 48 },
  avatarEditBadge: {
    position: 'absolute', bottom: 2, right: 2,
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },

  // 2FA
  twoFaIcon: { alignSelf: 'center', width: 88, height: 88, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  twoFaTitle: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  secretBox: { borderRadius: 14, padding: Spacing.three, borderWidth: 1, gap: 6 },
  secretLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 1 },
  secretValue: { fontSize: 16, fontWeight: '700', letterSpacing: 3 },

  dimText: { fontSize: 14, lineHeight: 21 },
});

