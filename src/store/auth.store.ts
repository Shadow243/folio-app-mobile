import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import { setApiToken } from '@/lib/api';
import { Organisation, User } from '@/lib/types';

const TOKEN_KEY = 'folio_auth_token';

interface AuthState {
  token: string | null;
  user: User | null;
  organisation: Organisation | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  initialize: () => Promise<void>;
  signIn: (token: string, user: User, organisation?: Organisation) => Promise<void>;
  signOut: () => Promise<void>;
  setUser: (user: User) => void;
  setOrganisation: (organisation: Organisation) => void;
  /** Stocke un token temporaire de vérification email sans marquer comme authentifié */
  setVerificationToken: (token: string) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  organisation: null,
  isAuthenticated: false,
  isLoading: true,

  initialize: async () => {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (token) {
        setApiToken(token);
        set({ token, isAuthenticated: true, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch {
      set({ isLoading: false });
    }
  },

  signIn: async (token, user, organisation) => {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    setApiToken(token);
    set({ token, user, organisation: organisation ?? null, isAuthenticated: true });
  },

  signOut: async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setApiToken(null);
    set({ token: null, user: null, organisation: null, isAuthenticated: false });
  },

  setUser: (user) => set({ user }),
  setOrganisation: (organisation) => set({ organisation }),

  setVerificationToken: (token) => {
    setApiToken(token);
    set({ token, isAuthenticated: false });
  },
}));
