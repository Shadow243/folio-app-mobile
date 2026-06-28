import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { api, getErrorMessage } from '@/lib/api';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSend() {
    if (!email.trim()) return;

    setLoading(true);
    try {
      await api.post('/v1/auth/forgot-password', { email });
      setSent(true);
    } catch (error) {
      Alert.alert('Erreur', getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ThemedText themeColor="textSecondary">← Retour</ThemedText>
        </TouchableOpacity>

        <View style={styles.header}>
          <ThemedText style={styles.title}>Forget{'\n'}Password?</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {sent
              ? 'Un email a été envoyé avec les instructions.'
              : 'Entre ton adresse email pour recevoir un lien de réinitialisation.'}
          </ThemedText>
        </View>

        {!sent ? (
          <View style={styles.form}>
            <AuthInput
              label="Email"
              placeholder="ton@email.com"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
            />
            <AuthButton title="Envoyer" onPress={handleSend} loading={loading} />
          </View>
        ) : (
          <View style={styles.form}>
            <AuthButton title="Retour à la connexion" onPress={() => router.replace('/(auth)/login')} />
            <TouchableOpacity onPress={() => router.push('/(auth)/reset-password')} style={styles.codeLink}>
              <ThemedText type="small" style={styles.accentText}>
                J'ai reçu mon code → Réinitialiser
              </ThemedText>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0F',
  },
  content: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    gap: Spacing.five,
  },
  backButton: {
    paddingTop: Spacing.two,
  },
  header: {
    gap: Spacing.two,
  },
  title: {
    fontSize: 36,
    fontWeight: '700',
    lineHeight: 44,
    color: '#FFFFFF',
  },
  form: {
    gap: Spacing.three,
  },
  accentText: {
    color: '#B5F23D',
  },
  codeLink: {
    alignItems: 'center',
  },
});
