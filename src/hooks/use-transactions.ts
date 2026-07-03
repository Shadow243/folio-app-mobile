import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api, getErrorMessage } from '@/lib/api';
import { Transaction, TransactionStatus } from '@/lib/types';

function extractList<T>(response: unknown): T[] {
  if (Array.isArray(response)) return response as T[];
  if (response && typeof response === 'object' && 'data' in response) {
    const inner = (response as { data: unknown }).data;
    if (Array.isArray(inner)) return inner as T[];
  }
  return [];
}

export interface CreateTransactionPayload {
  account_id: string;
  to_account_id?: string;
  project_id?: string;
  type: 'income' | 'expense' | 'transfer';
  amount: number;        // en centimes
  currency: string;
  category?: string;
  description?: string;
  transacted_at?: string;
}

export function useTransactions(organisationId: string | undefined, accountId?: string) {
  return useQuery({
    queryKey: ['transactions', organisationId, accountId],
    queryFn: async () => {
      const params = accountId ? `?account_id=${accountId}` : '';
      const { data } = await api.get(`/v1/organisations/${organisationId}/transactions${params}`);
      return extractList<Transaction>(data);
    },
    enabled: !!organisationId,
  });
}

export function useProjectTransactions(organisationId: string | undefined, projectId: string | undefined) {
  return useQuery({
    queryKey: ['transactions', organisationId, 'project', projectId],
    queryFn: async () => {
      const { data } = await api.get(
        `/v1/organisations/${organisationId}/transactions?project_id=${projectId}`
      );
      return extractList<Transaction>(data);
    },
    enabled: !!organisationId && !!projectId,
  });
}

export function usePendingTransactions(organisationId: string | undefined) {
  return useQuery({
    queryKey: ['transactions', organisationId, 'pending'],
    queryFn: async () => {
      const { data } = await api.get(`/v1/organisations/${organisationId}/transactions/pending`);
      return extractList<Transaction>(data);
    },
    enabled: !!organisationId,
  });
}

export function useSubmitTransaction(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateTransactionPayload) => {
      const { data } = await api.post<Transaction>(
        `/v1/organisations/${organisationId}/transactions`,
        payload
      );
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions', organisationId] });
      qc.invalidateQueries({ queryKey: ['accounts', organisationId] });
    },
  });
}

export function useApproveTransaction(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (transactionId: string) => {
      const { data } = await api.post<Transaction>(
        `/v1/organisations/${organisationId}/transactions/${transactionId}/approve`
      );
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['transactions', organisationId] }),
  });
}

export function useRejectTransaction(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const { data } = await api.post<Transaction>(
        `/v1/organisations/${organisationId}/transactions/${id}/reject`,
        { reason }
      );
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['transactions', organisationId] }),
  });
}
