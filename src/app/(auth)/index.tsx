import { router } from 'expo-router';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';

export default function WelcomeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.hero}>
        <View style={styles.iconContainer}>
          <ThemedText style={styles.icon}>💼</ThemedText>
        </View>
        <ThemedText style={styles.title}>
          Take Control of Your{'\n'}
          <ThemedText style={[styles.title, styles.accent]}>Finances Today!</ThemedText>
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" style={styles.subtitle}>
          Track your income and expenses, set financial goals, and make informed decisions about your money.
        </ThemedText>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.primaryButton} onPress={() => router.push('/(auth)/register')}>
          <ThemedText style={styles.primaryButtonText}>Get Started →</ThemedText>
        </TouchableOpacity>

        <TouchableOpacity style={styles.secondaryButton} onPress={() => router.push('/(auth)/login')}>
          <ThemedText type="small" themeColor="textSecondary">
            Already have an account?{' '}
            <ThemedText type="smallBold" style={styles.accentText}>
              Sign In
            </ThemedText>
          </ThemedText>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D0D0F',
    paddingHorizontal: Spacing.four,
    justifyContent: 'space-between',
    paddingBottom: Spacing.five,
  },
  hero: {
    flex: 1,
    justifyContent: 'center',
    gap: Spacing.three,
  },
  iconContainer: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: '#1A1A1E',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.two,
  },
  icon: {
    fontSize: 40,
  },
  title: {
    fontSize: 40,
    fontWeight: '700',
    lineHeight: 48,
    color: '#FFFFFF',
  },
  accent: {
    color: '#B5F23D',
  },
  accentText: {
    color: '#B5F23D',
  },
  subtitle: {
    lineHeight: 22,
  },
  actions: {
    gap: Spacing.two,
  },
  primaryButton: {
    backgroundColor: '#B5F23D',
    paddingVertical: Spacing.three,
    borderRadius: 16,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#0D0D0F',
    fontWeight: '700',
    fontSize: 16,
  },
  secondaryButton: {
    alignItems: 'center',
    paddingVertical: Spacing.two,
  },
});
