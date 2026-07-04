import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api } from '@/lib/api';

export interface UserSearchResult {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar: string | null;
}

export interface Invitation {
  id: string;
  group_id: string;
  group_name: string;
  group_type: string;
  org_name: string;
  amount: number;
  currency: string;
  period: string;
  invited_at: string;
}

export function useUserSearch(query: string) {
  return useQuery({
    queryKey: ['user-search', query],
    queryFn: async () => {
      if (query.trim().length < 2) return [];
      const { data } = await api.get(`/v1/users/search?q=${encodeURIComponent(query)}`);
      // Défensif : si la réponse n'est pas un tableau JSON propre (page d'interstitiel
      // ngrok, erreur HTML, etc.), ne jamais renvoyer autre chose qu'un tableau vide
      // plutôt que de faire planter le composant sur un `.map` en aval.
      return Array.isArray(data) ? (data as UserSearchResult[]) : [];
    },
    enabled: query.trim().length >= 2,
    staleTime: 10_000,
    retry: false,
  });
}

export function useMyInvitations() {
  return useQuery({
    queryKey: ['my-invitations'],
    queryFn: async () => {
      const { data } = await api.get('/v1/my-invitations');
      return data as Invitation[];
    },
  });
}

export function useAcceptInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => {
      await api.post(`/v1/contribution-members/${memberId}/accept`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-invitations'] });
      qc.invalidateQueries({ queryKey: ['contributions'] });
    },
  });
}
