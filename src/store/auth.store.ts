import * as SecureStore from 'expo-secure-store';
import { create } from 'zustand';

import { api, setApiToken } from '@/lib/api';
import { reconnectEcho } from '@/lib/echo';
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
        reconnectEcho();
        set({ token, isAuthenticated: true });

        // Le token seul ne suffit pas : sans le profil rechargé, `user` reste null après
        // un simple redémarrage de l'app, ce qui casse toute logique basée sur son id
        // (ex. distinguer "mes messages" des autres dans le chat).
        // Volontairement PAS awaité : ce fetch réseau ne doit pas retarder la fin du
        // splash screen (chaque requête peut prendre plusieurs secondes sur un tunnel
        // ngrok gratuit) — l'app s'affiche tout de suite et `user` se peuple dès que
        // la réponse arrive.
        api.get<User>('/v1/auth/me')
          .then(({ data }) => set({ user: data }))
          .catch(() => {
            // Silencieux : l'app reste utilisable, `user` sera peuplé au prochain signIn
          });
      }
    } finally {
      set({ isLoading: false });
    }
  },

  signIn: async (token, user, organisation) => {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    setApiToken(token);
    reconnectEcho();
    set({ token, user, organisation: organisation ?? null, isAuthenticated: true });
  },

  signOut: async () => {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    setApiToken(null);
    reconnectEcho();
    set({ token: null, user: null, organisation: null, isAuthenticated: false });
  },

  setUser: (user) => set({ user }),
  setOrganisation: (organisation) => set({ organisation }),

  setVerificationToken: (token) => {
    setApiToken(token);
    set({ token, isAuthenticated: false });
  },
}));
