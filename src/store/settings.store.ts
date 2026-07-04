import * as SecureStore from 'expo-secure-store';
import { Appearance } from 'react-native';
import { create } from 'zustand';

export type AppLanguage = 'fr' | 'en';
export type AppTheme = 'dark' | 'light' | 'system';

interface SettingsState {
  language: AppLanguage;
  theme: AppTheme;
  /** Télécharger automatiquement les images du chat (sinon, appui manuel pour économiser les données). */
  autoDownloadImages: boolean;
  isLoaded: boolean;
  loadSettings: () => Promise<void>;
  setLanguage: (lang: AppLanguage) => void;
  setTheme: (theme: AppTheme) => void;
  setAutoDownloadImages: (value: boolean) => void;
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
  autoDownloadImages: false,
  isLoaded: false,

  loadSettings: async () => {
    try {
      const raw = await SecureStore.getItemAsync(SETTINGS_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<SettingsState>;
        const theme = (saved.theme ?? 'dark') as AppTheme;
        const language = (saved.language ?? 'fr') as AppLanguage;
        const autoDownloadImages = saved.autoDownloadImages ?? false;
        applyTheme(theme);
        set({ theme, language, autoDownloadImages, isLoaded: true });
        return;
      }
    } catch {}
    set({ isLoaded: true });
  },

  setLanguage: (language) => {
    set({ language });
    const { theme, autoDownloadImages } = get();
    SecureStore.setItemAsync(SETTINGS_KEY, JSON.stringify({ theme, language, autoDownloadImages })).catch(() => {});
  },

  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
    const { language, autoDownloadImages } = get();
    SecureStore.setItemAsync(SETTINGS_KEY, JSON.stringify({ theme, language, autoDownloadImages })).catch(() => {});
  },

  setAutoDownloadImages: (autoDownloadImages) => {
    set({ autoDownloadImages });
    const { theme, language } = get();
    SecureStore.setItemAsync(SETTINGS_KEY, JSON.stringify({ theme, language, autoDownloadImages })).catch(() => {});
  },
}));
