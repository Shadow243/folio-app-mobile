import * as SecureStore from 'expo-secure-store';
import { Appearance } from 'react-native';
import { create } from 'zustand';

export type AppLanguage = 'fr' | 'en';
export type AppTheme = 'dark' | 'light' | 'system';

interface SettingsState {
  language: AppLanguage;
  theme: AppTheme;
  isLoaded: boolean;
  loadSettings: () => Promise<void>;
  setLanguage: (lang: AppLanguage) => void;
  setTheme: (theme: AppTheme) => void;
}

const SETTINGS_KEY = 'folio_settings';

function applyTheme(theme: AppTheme) {
  if (theme === 'system') {
    Appearance.setColorScheme(null);
  } else {
    Appearance.setColorScheme(theme);
  }
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  language: 'fr',
  theme: 'dark',
  isLoaded: false,

  loadSettings: async () => {
    try {
      const raw = await SecureStore.getItemAsync(SETTINGS_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<SettingsState>;
        const theme = (saved.theme ?? 'dark') as AppTheme;
        const language = (saved.language ?? 'fr') as AppLanguage;
        applyTheme(theme);
        set({ theme, language, isLoaded: true });
        return;
      }
    } catch {}
    set({ isLoaded: true });
  },

  setLanguage: (language) => {
    set({ language });
    const { theme } = get();
    SecureStore.setItemAsync(SETTINGS_KEY, JSON.stringify({ theme, language })).catch(() => {});
  },

  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
    const { language } = get();
    SecureStore.setItemAsync(SETTINGS_KEY, JSON.stringify({ theme, language })).catch(() => {});
  },
}));
