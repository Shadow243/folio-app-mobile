import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';

export interface AppNotification {
  id: string;
  type: string;
  data: {
    type: string;
    transaction_id?: string;
    amount?: number;
    currency?: string;
    tx_type?: string;
    tx_type_label?: string;
    account_name?: string;
    submitter_name?: string;
    approver_name?: string;
    rejector_name?: string;
    rejection_reason?: string;
    requires_approval?: boolean;
  };
  read: boolean;
  read_at: string | null;
  created_at: string;
}

interface NotificationsResponse {
  data: AppNotification[];
  unread_count: number;
}

export function useNotifications() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async (): Promise<NotificationsResponse> => {
      const { data } = await api.get('/v1/notifications');
      return data as NotificationsResponse;
    },
    refetchInterval: 30_000, // rafraîchir toutes les 30 secondes
  });
}

export function useMarkAllRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => { await api.post('/v1/notifications/read-all'); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.post(`/v1/notifications/${id}/read`); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}
