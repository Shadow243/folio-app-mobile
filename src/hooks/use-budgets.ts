import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { Budget, BudgetPeriod } from '@/lib/types';

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object' && 'data' in res) {
    const d = (res as { data: unknown }).data;
    if (Array.isArray(d)) return d as T[];
  }
  return [];
}

export function useBudgets(organisationId: string | undefined, activeOnly = true) {
  return useQuery({
    queryKey: ['budgets', organisationId, activeOnly],
    queryFn: async () => {
      const params = activeOnly ? '' : '?all=true';
      const { data } = await api.get(`/v1/organisations/${organisationId}/budgets${params}`);
      return extractList<Budget>(data);
    },
    enabled: !!organisationId,
  });
}

export interface CreateBudgetPayload {
  name: string;
  category: string;
  amount: number;          // en centimes
  currency: string;
  period: BudgetPeriod;
  start_date?: string;
  end_date?: string;
  alert_threshold?: number;
  description?: string;
}

export function useCreateBudget(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateBudgetPayload): Promise<Budget> => {
      const { data } = await api.post(`/v1/organisations/${organisationId}/budgets`, payload);
      return data?.data ?? data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['budgets', organisationId] }),
  });
}

export function useUpdateBudget(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...payload }: Partial<CreateBudgetPayload> & { id: string; is_active?: boolean }): Promise<Budget> => {
      const { data } = await api.patch(`/v1/organisations/${organisationId}/budgets/${id}`, payload);
      return data?.data ?? data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['budgets', organisationId] }),
  });
}

export function useDeleteBudget(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/v1/organisations/${organisationId}/budgets/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['budgets', organisationId] }),
  });
}
