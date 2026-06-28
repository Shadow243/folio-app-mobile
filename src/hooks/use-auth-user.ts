import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, getErrorMessage } from '@/lib/api';
import { User } from '@/lib/types';
import { useAuthStore } from '@/store/auth.store';

export interface UpdateProfilePayload {
  first_name?: string;
  last_name?: string;
  phone?: string | null;
  locale?: string;
  avatar?: string | null;
}

export function useCurrentUser() {
  const setUser = useAuthStore((s) => s.setUser);

  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const { data } = await api.get<User>('/v1/auth/me');
      setUser(data);
      return data;
    },
    staleTime: 1000 * 60 * 5,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  const setUser = useAuthStore((s) => s.setUser);
  return useMutation({
    mutationFn: async (payload: UpdateProfilePayload): Promise<User> => {
      const { data } = await api.patch<User>('/v1/auth/profile', payload);
      return data;
    },
    onSuccess: (user) => {
      setUser(user);
      queryClient.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

export function useEnableTwoFactor() {
  return useMutation({
    mutationFn: async (): Promise<{ secret: string; qr_code_url: string }> => {
      const { data } = await api.post('/v1/auth/two-factor/enable');
      return data;
    },
  });
}

export function useConfirmTwoFactor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      await api.post('/v1/auth/two-factor/confirm', { code });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  });
}

export function useDisableTwoFactor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      await api.delete('/v1/auth/two-factor', { data: { code } });
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['me'] }),
  });
}
