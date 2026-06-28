import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { Account } from '@/lib/types';

function extractList<T>(response: unknown): T[] {
  if (Array.isArray(response)) return response as T[];
  if (response && typeof response === 'object' && 'data' in response) {
    const inner = (response as { data: unknown }).data;
    if (Array.isArray(inner)) return inner as T[];
  }
  return [];
}

export function useAccounts(organisationId: string | undefined) {
  return useQuery({
    queryKey: ['accounts', organisationId],
    queryFn: async () => {
      const { data } = await api.get(`/v1/organisations/${organisationId}/accounts`);
      return extractList<Account>(data);
    },
    enabled: !!organisationId,
  });
}

export interface CurrencyBalance {
  currency: string;
  total: number;
  accountCount: number;
}

export function useBalancesByCurrency(accounts: Account[] | undefined): CurrencyBalance[] {
  if (!accounts || accounts.length === 0) return [];

  const map: Record<string, CurrencyBalance> = {};
  for (const acc of accounts) {
    if (!acc.is_active) continue;
    if (!map[acc.currency]) {
      map[acc.currency] = { currency: acc.currency, total: 0, accountCount: 0 };
    }
    map[acc.currency].total += acc.balance;
    map[acc.currency].accountCount += 1;
  }

  return Object.values(map).sort((a, b) => b.total - a.total);
}
