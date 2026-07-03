import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export interface Task {
  id: string;
  organisation_id: string;
  created_by: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  category: string | null;
  due_date: string | null;
  due_time: string | null;
  is_completed: boolean;
  completed_at: string | null;
  linked_type: string | null;
  linked_id: string | null;
  created_at: string;
}

const PRIORITY_ORDER: Record<TaskPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

export function useTasks(organisationId: string | undefined, completed = false) {
  return useQuery({
    queryKey: ['tasks', organisationId, completed],
    queryFn: async () => {
      const { data } = await api.get(
        `/v1/organisations/${organisationId}/tasks?completed=${completed}`
      );
      return (Array.isArray(data) ? data : data?.data ?? []) as Task[];
    },
    enabled: !!organisationId,
  });
}

export function useCreateTask(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      title: string; description?: string; priority?: TaskPriority;
      category?: string; due_date?: string; due_time?: string;
      linked_type?: string; linked_id?: string;
    }): Promise<Task> => {
      const { data } = await api.post(`/v1/organisations/${organisationId}/tasks`, payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks', organisationId, false] });
      qc.invalidateQueries({ queryKey: ['tasks', organisationId, true] });
    },
  });
}

export function useToggleTask(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (taskId: string): Promise<Task> => {
      const { data } = await api.post(`/v1/organisations/${organisationId}/tasks/${taskId}/toggle`);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks', organisationId, false] });
      qc.invalidateQueries({ queryKey: ['tasks', organisationId, true] });
    },
  });
}

export function useDeleteTask(organisationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (taskId: string) => {
      await api.delete(`/v1/organisations/${organisationId}/tasks/${taskId}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tasks', organisationId, false] });
      qc.invalidateQueries({ queryKey: ['tasks', organisationId, true] });
    },
  });
}

export const PRIORITY_COLOR: Record<TaskPriority, string> = {
  urgent: '#FF4D4D',
  high:   '#F59E0B',
  medium: '#3B82F6',
  low:    '#888896',
};

export const PRIORITY_LABEL: Record<TaskPriority, string> = {
  urgent: 'Urgent',
  high:   'Haute',
  medium: 'Moyenne',
  low:    'Basse',
};
