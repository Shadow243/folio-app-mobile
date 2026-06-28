import { useState } from 'react';
import { StyleSheet, TextInput, TextInputProps, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';

interface AuthInputProps extends TextInputProps {
  label?: string;
  error?: string;
  rightElement?: React.ReactNode;
}

export function AuthInput({ label, error, rightElement, style, ...props }: AuthInputProps) {
  const C = useColors();
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={s.wrapper}>
      {label && (
        <ThemedText type="small" style={[s.label, { color: C.textSecondary }]}>
          {label}
        </ThemedText>
      )}
      <View
        style={[
          s.inputRow,
          { backgroundColor: C.surface, borderColor: C.border },
          isFocused && { borderColor: C.accent },
          !!error && { borderColor: C.danger },
        ]}>
        <TextInput
          style={[s.input, { color: C.text }, style]}
          placeholderTextColor={C.textTertiary}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...props}
        />
        {rightElement}
      </View>
      {error && (
        <ThemedText type="small" style={[s.errorText, { color: C.danger }]}>
          {error}
        </ThemedText>
      )}
    </View>
  );
}

export function AuthButton({
  title,
  onPress,
  loading,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  variant?: 'primary' | 'ghost';
}) {
  const C = useColors();

  return (
    <TouchableOpacity
      style={[
        s.button,
        { backgroundColor: C.accent },
        variant === 'ghost' && { backgroundColor: C.surface, borderWidth: 1, borderColor: C.border },
      ]}
      onPress={onPress}
      disabled={loading}
      activeOpacity={0.8}>
      <ThemedText
        style={[
          s.buttonText,
          { color: C.accentFg },
          variant === 'ghost' && { color: C.text },
        ]}>
        {loading ? 'Chargement...' : title}
      </ThemedText>
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  wrapper: { gap: 6 },
  label: { marginLeft: 2 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
  },
  input: {
    flex: 1,
    fontSize: 16,
    paddingVertical: Spacing.three,
  },
  errorText: { marginLeft: 2 },
  button: {
    paddingVertical: Spacing.three,
    borderRadius: 16,
    alignItems: 'center',
  },
  buttonText: {
    fontWeight: '700',
    fontSize: 16,
  },
});
