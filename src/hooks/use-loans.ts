import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { Loan, LoanDirection, LoanRepayment, LoanStatus } from '@/lib/types';

function extractList<T>(response: unknown): T[] {
  if (Array.isArray(response)) return response as T[];
  if (response && typeof response === 'object' && 'data' in response) {
    const inner = (response as { data: unknown }).data;
    if (Array.isArray(inner)) return inner as T[];
  }
  return [];
}

export function useLoans(
  organisationId: string | undefined,
  direction?: LoanDirection,
  status?: LoanStatus,
) {
  return useQuery({
    queryKey: ['loans', organisationId, direction, status],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (direction) params.set('direction', direction);
      if (status)    params.set('status', status);
      const { data } = await api.get(
        `/v1/organisations/${organisationId}/loans?${params}`
      );
      return extractList<Loan>(data);
    },
    enabled: !!organisationId,
  });
}

export function useLoan(organisationId: string | undefined, loanId: string | undefined) {
  return useQuery({
    queryKey: ['loans', organisationId, loanId],
    queryFn: async () => {
      const { data } = await api.get(`/v1/organisations/${organisationId}/loans/${loanId}`);
      return (data?.data ?? data) as Loan;
    },
    enabled: !!organisationId && !!loanId,
  });
}

export interface CreateLoanPayload {
  direction: LoanDirection;
  contact_name: string;
  contact_phone?: string;
  amount: number;
  currency: string;
  account_id?: string;
  due_date?: string;
  description?: string;
  loaned_at?: string;
}

export function useCreateLoan(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateLoanPayload): Promise<Loan> => {
      const { data } = await api.post(`/v1/organisations/${organisationId}/loans`, payload);
      return data?.data ?? data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['loans', organisationId] }),
  });
}

export interface RepayPayload {
  amount: number;
  payment_method: 'account' | 'cash';
  account_id?: string;
  description?: string;
  repaid_at?: string;
}

export function useRepayLoan(organisationId: string, loanId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: RepayPayload): Promise<LoanRepayment> => {
      const { data } = await api.post(
        `/v1/organisations/${organisationId}/loans/${loanId}/repay`,
        payload
      );
      return data?.data ?? data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['loans', organisationId] });
      qc.invalidateQueries({ queryKey: ['accounts', organisationId] });
    },
  });
}
