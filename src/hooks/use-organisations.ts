import { useQuery } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { Organisation } from '@/lib/types';

function extractList<T>(response: unknown): T[] {
  if (Array.isArray(response)) return response as T[];
  if (response && typeof response === 'object' && 'data' in response) {
    const inner = (response as { data: unknown }).data;
    if (Array.isArray(inner)) return inner as T[];
  }
  return [];
}

export function useOrganisations() {
  return useQuery({
    queryKey: ['organisations'],
    queryFn: async () => {
      const { data } = await api.get('/v1/organisations');
      return extractList<Organisation>(data);
    },
  });
}

export function useOrganisation(id: string) {
  return useQuery({
    queryKey: ['organisations', id],
    queryFn: async () => {
      const { data } = await api.get(`/v1/organisations/${id}`);
      const item = data?.data ?? data;
      return (item ?? null) as Organisation | null;
    },
    enabled: !!id,
  });
}
