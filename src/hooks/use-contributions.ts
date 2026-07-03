import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface ContributionMember {
  id: string;
  group_id: string;
  name: string;
  phone: string | null;
  tontine_order: number;
  has_received_tontine: boolean;
  received_at: string | null;
  is_active: boolean;
  paid_this_cycle: boolean;
  payment_id: string | null;
}

export interface ContributionGroup {
  id: string;
  organisation_id: string;
  name: string;
  type: 'cotisation' | 'tontine';
  type_label: string;
  amount: number;
  currency: string;
  period: string;
  period_label: string;
  description: string | null;
  is_active: boolean;
  account_id: string | null;
  members_count: number;
  current_cycle_label: string;
  total_expected_cycle: number;
  total_collected_cycle: number;
  paid_count: number;
  members: ContributionMember[];
  created_at: string;
}

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object' && 'data' in res) {
    const d = (res as { data: unknown }).data;
    if (Array.isArray(d)) return d as T[];
  }
  return [];
}

export function useContributions(organisationId: string | undefined) {
  return useQuery({
    queryKey: ['contributions', organisationId],
    queryFn: async () => {
      const { data } = await api.get(`/v1/organisations/${organisationId}/contributions`);
      return extractList<ContributionGroup>(data);
    },
    enabled: !!organisationId,
  });
}

export function useCreateContribution(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      name: string; type: 'cotisation' | 'tontine';
      amount: number; currency: string; period: string;
      description?: string; account_id?: string;
    }) => {
      const { data } = await api.post(`/v1/organisations/${organisationId}/contributions`, payload);
      return data?.data ?? data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contributions', organisationId] }),
  });
}

export function useAddMember(organisationId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { name: string; phone?: string; tontine_order?: number }) => {
      const { data } = await api.post(
        `/v1/organisations/${organisationId}/contributions/${groupId}/members`, payload
      );
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contributions', organisationId] }),
  });
}

export function useRecordPayment(organisationId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      member_id: string; amount?: number;
      payment_method?: 'cash' | 'account'; account_id?: string; note?: string;
    }) => {
      const { data } = await api.post(
        `/v1/organisations/${organisationId}/contributions/${groupId}/pay`, payload
      );
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contributions', organisationId] }),
  });
}

export function useMarkTontineReceived(organisationId: string, groupId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (memberId: string) => {
      const { data } = await api.post(
        `/v1/organisations/${organisationId}/contributions/${groupId}/members/${memberId}/received`
      );
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contributions', organisationId] }),
  });
}
