import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface Project {
  id: string;
  organisation_id: string;
  name: string;
  description: string | null;
  target_amount: number;
  currency: string;
  color: string | null;
  icon: string;
  target_date: string | null;
  is_active: boolean;
  is_completed: boolean;
  completed_at: string | null;
  spent: number;
  remaining: number;
  progress_percent: number;
  transactions_count: number;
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

export function useProjects(organisationId: string | undefined) {
  return useQuery({
    queryKey: ['projects', organisationId],
    queryFn: async () => {
      const { data } = await api.get(`/v1/organisations/${organisationId}/projects`);
      return extractList<Project>(data);
    },
    enabled: !!organisationId,
  });
}

export interface CreateProjectPayload {
  name: string;
  description?: string;
  target_amount: number;
  currency: string;
  color?: string;
  icon?: string;
  target_date?: string;
}

export function useCreateProject(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateProjectPayload): Promise<Project> => {
      const { data } = await api.post(`/v1/organisations/${organisationId}/projects`, payload);
      return data?.data ?? data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', organisationId] }),
  });
}

export function useCompleteProject(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (projectId: string): Promise<Project> => {
      const { data } = await api.post(`/v1/organisations/${organisationId}/projects/${projectId}/complete`);
      return data?.data ?? data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', organisationId] }),
  });
}

export function useDeleteProject(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (projectId: string) => {
      await api.delete(`/v1/organisations/${organisationId}/projects/${projectId}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['projects', organisationId] }),
  });
}
