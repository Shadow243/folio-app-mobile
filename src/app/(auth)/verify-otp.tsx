import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton } from '@/components/auth/auth-input';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { api, getErrorMessage } from '@/lib/api';
import { AuthTokenResponse } from '@/lib/types';
import { useAuthStore } from '@/store/auth.store';

const OTP_LENGTH = 6;

export default function VerifyOtpScreen() {
  const [otp, setOtp] = useState(Array(OTP_LENGTH).fill(''));
  const [loading, setLoading] = useState(false);
  const inputs = useRef<(TextInput | null)[]>([]);
  const signIn = useAuthStore((s) => s.signIn);

  function handleChange(value: string, index: number) {
    const digit = value.replace(/[^0-9]/g, '').slice(-1);
    const newOtp = [...otp];
    newOtp[index] = digit;
    setOtp(newOtp);

    if (digit && index < OTP_LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    }

    // Auto-submit quand le dernier chiffre est saisi
    if (digit && index === OTP_LENGTH - 1) {
      const code = newOtp.join('');
      if (code.length === OTP_LENGTH) {
        setTimeout(() => handleVerifyWithCode(code), 100);
      }
    }
  }

  function handleKeyPress(key: string, index: number) {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  }

  async function handleVerifyWithCode(code: string) {
    if (code.length < OTP_LENGTH) return;
    setLoading(true);
    try {
      const { data } = await api.post<AuthTokenResponse>('/v1/auth/email/verify', { code });
      // signIn met isAuthenticated=true → (auth)/_layout.tsx redirige automatiquement vers /(app)
      await signIn(data.access_token, data.user);
    } catch (error) {
      Alert.alert('Code invalide', getErrorMessage(error));
      setOtp(Array(OTP_LENGTH).fill(''));
      inputs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify() {
    handleVerifyWithCode(otp.join(''));
  }

  async function handleResend() {
    try {
      await api.post('/v1/auth/email/resend');
      Alert.alert('Code envoyé', 'Un nouveau code a été envoyé à ton email.');
    } catch (error) {
      Alert.alert('Erreur', getErrorMessage(error));
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.header}>
          <ThemedText style={styles.title}>Verify{'\n'}Your Email</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Entrez le code à {OTP_LENGTH} chiffres envoyé à votre email.
          </ThemedText>
        </View>

        <View style={styles.otpRow}>
          {otp.map((digit, i) => (
            <TextInput
              key={i}
              ref={(ref) => {
                inputs.current[i] = ref;
              }}
              style={[styles.otpInput, digit ? styles.otpInputFilled : null]}
              value={digit}
              onChangeText={(v) => handleChange(v, i)}
              onKeyPress={({ nativeEvent }) => handleKeyPress(nativeEvent.key, i)}
              keyboardType="number-pad"
              maxLength={1}
              textAlign="center"
              selectionColor="#B5F23D"
            />
          ))}
        </View>

        <View style={styles.form}>
          <AuthButton title="Vérifier" onPress={handleVerify} loading={loading} />
          <TouchableOpacity onPress={handleResend} style={styles.resendLink}>
            <ThemedText type="small" themeColor="textSecondary">
              Pas reçu ?{' '}
              <ThemedText type="smallBold" style={styles.accentText}>
                Renvoyer le code
              </ThemedText>
            </ThemedText>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D0F' },
  content: { flex: 1, paddingHorizontal: Spacing.four, paddingTop: Spacing.five, gap: Spacing.five },
  header: { gap: Spacing.two },
  title: { fontSize: 36, fontWeight: '700', lineHeight: 44, color: '#FFFFFF' },
  otpRow: { flexDirection: 'row', gap: Spacing.two, justifyContent: 'center' },
  otpInput: {
    width: 48,
    height: 60,
    backgroundColor: '#1A1A1E',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2A2A30',
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '700',
  },
  otpInputFilled: { borderColor: '#B5F23D' },
  form: { gap: Spacing.three },
  accentText: { color: '#B5F23D' },
  resendLink: { alignItems: 'center' },
});
