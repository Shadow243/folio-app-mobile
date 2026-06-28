import axios from 'axios';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { api, getErrorMessage } from '@/lib/api';
import { AuthTokenResponse } from '@/lib/types';
import { useAuthStore } from '@/store/auth.store';

interface LoginResponse extends AuthTokenResponse {
  email_not_verified?: boolean;
  verification_token?: string;
}

export default function LoginScreen() {
  const [email, setEmail]   = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [errors, setErrors]     = useState<Record<string, string>>({});
  const [notVerified, setNotVerified] = useState(false);

  const signIn = useAuthStore((s) => s.signIn);
  const setVerificationToken = useAuthStore((s) => s.setVerificationToken);

  async function handleLogin() {
    setErrors({});
    setNotVerified(false);
    const newErrors: Record<string, string> = {};
    if (!email.trim()) newErrors.email    = "L'email est requis";
    if (!password)     newErrors.password = 'Le mot de passe est requis';
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); return; }

    setLoading(true);
    try {
      const { data } = await api.post<LoginResponse>('/v1/auth/login', { email, password });
      await signIn(data.access_token, data.user);
      // (auth)/_layout.tsx redirige automatiquement vers /(app) quand isAuthenticated=true
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 403) {
        const data = error.response.data as LoginResponse;
        if (data.email_not_verified) {
          // Stocker le token de vérification pour le verify-otp
          if (data.verification_token) {
            setVerificationToken(data.verification_token);
          }
          setNotVerified(true);
          return;
        }
      }
      Alert.alert('Erreur de connexion', getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleResendAndVerify() {
    router.push('/(auth)/verify-otp');
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <ThemedText themeColor="textSecondary">← Retour</ThemedText>
          </TouchableOpacity>

          <View style={styles.header}>
            <ThemedText style={styles.title}>Hey,{'\n'}Welcome Back</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Connecte-toi à ton compte pour continuer
            </ThemedText>
          </View>

          {/* Bannière email non vérifié */}
          {notVerified && (
            <View style={styles.verifyBanner}>
              <ThemedText style={styles.verifyBannerTitle}>📧 Email non vérifié</ThemedText>
              <ThemedText type="small" style={styles.verifyBannerText}>
                Ton adresse email n'a pas encore été confirmée. Vérifie ta boîte mail et entre le code reçu.
              </ThemedText>
              <TouchableOpacity style={styles.verifyBtn} onPress={handleResendAndVerify}>
                <ThemedText style={styles.verifyBtnText}>Vérifier mon email →</ThemedText>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.form}>
            <AuthInput
              label="Email"
              placeholder="ton@email.com"
              value={email}
              onChangeText={(v) => { setEmail(v); setNotVerified(false); }}
              keyboardType="email-address"
              autoCapitalize="none"
              error={errors.email}
            />
            <AuthInput
              label="Mot de passe"
              placeholder="••••••••"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              error={errors.password}
            />

            <TouchableOpacity onPress={() => router.push('/(auth)/forgot-password')} style={styles.forgotLink}>
              <ThemedText type="small" style={styles.accentText}>Mot de passe oublié ?</ThemedText>
            </TouchableOpacity>

            <AuthButton title="Se connecter" onPress={handleLogin} loading={loading} />

            <View style={styles.divider}>
              <View style={styles.dividerLine} />
              <ThemedText type="small" themeColor="textSecondary">ou</ThemedText>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity style={styles.registerLink} onPress={() => router.push('/(auth)/register')}>
              <ThemedText type="small" themeColor="textSecondary">
                Pas encore de compte ?{' '}
                <ThemedText type="smallBold" style={styles.accentText}>S'inscrire</ThemedText>
              </ThemedText>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: '#0D0D0F' },
  scroll:      { paddingHorizontal: Spacing.four, paddingBottom: Spacing.five, gap: Spacing.four },
  backButton:  { paddingTop: Spacing.two },
  header:      { gap: Spacing.two },
  title:       { fontSize: 36, fontWeight: '700', lineHeight: 44, color: '#FFFFFF' },
  form:        { gap: Spacing.three },
  forgotLink:  { alignSelf: 'flex-end' },
  accentText:  { color: '#B5F23D' },
  divider:     { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  dividerLine: { flex: 1, height: 1, backgroundColor: '#2A2A30' },
  registerLink:{ alignItems: 'center' },

  // Email non vérifié
  verifyBanner: {
    backgroundColor: '#F59E0B18',
    borderRadius: 16,
    padding: Spacing.three,
    gap: Spacing.two,
    borderWidth: 1,
    borderColor: '#F59E0B50',
  },
  verifyBannerTitle: { color: '#F59E0B', fontWeight: '700', fontSize: 15 },
  verifyBannerText:  { color: '#F59E0B', lineHeight: 20, opacity: 0.85 },
  verifyBtn: {
    backgroundColor: '#F59E0B',
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    marginTop: 4,
  },
  verifyBtnText: { color: '#0D0D0F', fontWeight: '700', fontSize: 14 },
});
