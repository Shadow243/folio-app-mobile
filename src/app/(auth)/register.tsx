import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { api, getErrorMessage } from '@/lib/api';
import { AuthTokenResponse } from '@/lib/types';
import { useAuthStore } from '@/store/auth.store';

export default function RegisterScreen() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const setVerificationToken = useAuthStore((s) => s.setVerificationToken);

  async function handleRegister() {
    setErrors({});
    const newErrors: Record<string, string> = {};
    if (!firstName.trim()) newErrors.first_name = 'Le prénom est requis';
    if (!lastName.trim()) newErrors.last_name = 'Le nom est requis';
    if (!email.trim()) newErrors.email = "L'email est requis";
    if (!password) newErrors.password = 'Le mot de passe est requis';
    if (password !== passwordConfirmation) newErrors.password_confirmation = 'Les mots de passe ne correspondent pas';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post<AuthTokenResponse>('/v1/auth/register', {
        first_name: firstName,
        last_name: lastName,
        email,
        password,
        password_confirmation: passwordConfirmation,
      });
      // Stocker le token sans marquer comme authentifié → ira vers verify-otp
      setVerificationToken(data.access_token);
      router.push('/(auth)/verify-otp');
    } catch (error) {
      Alert.alert("Erreur d'inscription", getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ThemedText themeColor="textSecondary">← Retour</ThemedText>
        </TouchableOpacity>

        <View style={styles.header}>
          <ThemedText style={styles.title}>Let's get{'\n'}Started</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Crée ton compte en quelques secondes
          </ThemedText>
        </View>

        <View style={styles.form}>
          <AuthInput
            label="Prénom"
            placeholder="Jean"
            value={firstName}
            onChangeText={setFirstName}
            autoCapitalize="words"
            error={errors.first_name}
          />
          <AuthInput
            label="Nom"
            placeholder="Dupont"
            value={lastName}
            onChangeText={setLastName}
            autoCapitalize="words"
            error={errors.last_name}
          />
          <AuthInput
            label="Email"
            placeholder="ton@email.com"
            value={email}
            onChangeText={setEmail}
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
          <AuthInput
            label="Confirmer le mot de passe"
            placeholder="••••••••"
            value={passwordConfirmation}
            onChangeText={setPasswordConfirmation}
            secureTextEntry
            error={errors.password_confirmation}
          />

          <AuthButton title="S'inscrire" onPress={handleRegister} loading={loading} />

          <TouchableOpacity style={styles.loginLink} onPress={() => router.push('/(auth)/login')}>
            <ThemedText type="small" themeColor="textSecondary">
              Déjà un compte ?{' '}
              <ThemedText type="smallBold" style={styles.accentText}>
                Se connecter
              </ThemedText>
            </ThemedText>
          </TouchableOpacity>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0F' },
  scroll: { paddingHorizontal: Spacing.four, paddingBottom: Spacing.five, gap: Spacing.four },
  backButton: { paddingTop: Spacing.two },
  header: { gap: Spacing.two },
  title: { fontSize: 36, fontWeight: '700', lineHeight: 44, color: '#FFFFFF' },
  form: { gap: Spacing.three },
  accentText: { color: '#B5F23D' },
  loginLink: { alignItems: 'center' },
});
