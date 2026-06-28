import { useColorScheme } from 'react-native';

import { darkColors, lightColors, type AppColors } from '@/constants/colors';
import { useSettingsStore } from '@/store/settings.store';

export function useColors(): AppColors {
  const { theme } = useSettingsStore();
  const system = useColorScheme();
  const effective = theme === 'system' ? (system ?? 'dark') : theme;
  return effective === 'dark' ? darkColors : lightColors;
}
