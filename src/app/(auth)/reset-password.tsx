import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { api, getErrorMessage } from '@/lib/api';

export default function ResetPasswordScreen() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleReset() {
    if (!email || !code || !password || password !== passwordConfirmation) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs correctement.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/v1/auth/reset-password', {
        email,
        code,
        password,
        password_confirmation: passwordConfirmation,
      });
      Alert.alert('Succès', 'Mot de passe réinitialisé avec succès.', [
        { text: 'Se connecter', onPress: () => router.replace('/(auth)/login') },
      ]);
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
          <ThemedText style={styles.title}>Create New{'\n'}Password</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Ton nouveau mot de passe doit être différent des précédents.
          </ThemedText>
        </View>

        <View style={styles.form}>
          <AuthInput
            label="Email"
            placeholder="ton@email.com"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <AuthInput
            label="Code reçu par email"
            placeholder="123456"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
          />
          <AuthInput
            label="Nouveau mot de passe"
            placeholder="••••••••"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <AuthInput
            label="Confirmer le mot de passe"
            placeholder="••••••••"
            value={passwordConfirmation}
            onChangeText={setPasswordConfirmation}
            secureTextEntry
          />
          <AuthButton title="Enregistrer" onPress={handleReset} loading={loading} />
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0F' },
  content: { flex: 1, paddingHorizontal: Spacing.four, gap: Spacing.five },
  backButton: { paddingTop: Spacing.two },
  header: { gap: Spacing.two },
  title: { fontSize: 36, fontWeight: '700', lineHeight: 44, color: '#FFFFFF' },
  form: { gap: Spacing.three },
});
