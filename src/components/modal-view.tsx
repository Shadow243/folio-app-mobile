import { KeyboardAvoidingView, Platform, StyleProp, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useColors } from '@/hooks/use-colors';

interface ModalViewProps {
  children: React.ReactNode;
  withKeyboard?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Wrapper fiable pour les Modals plein-écran.
 * useSafeAreaInsets() est plus fiable que SafeAreaView à l'intérieur d'un Modal
 * car SafeAreaView peut ne pas recevoir le contexte SafeAreaProvider du Modal natif.
 */
export function ModalView({ children, withKeyboard = false, style }: ModalViewProps) {
  const C = useColors();
  const insets = useSafeAreaInsets();

  const container = (
    <View
      style={[
        {
          flex: 1,
          backgroundColor: C.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
        },
        style,
      ]}>
      {children}
    </View>
  );

  if (withKeyboard) {
    return (
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: C.background }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={insets.top}>
        {container}
      </KeyboardAvoidingView>
    );
  }

  return container;
}
