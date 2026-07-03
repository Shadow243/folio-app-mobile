import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { Conversation, ConversationType } from '@/lib/types';

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object' && 'data' in res) {
    const d = (res as { data: unknown }).data;
    if (Array.isArray(d)) return d as T[];
  }
  return [];
}

export function useConversations() {
  return useQuery({
    queryKey: ['conversations'],
    queryFn: async () => {
      const { data } = await api.get('/v1/conversations');
      return extractList<Conversation>(data);
    },
    refetchInterval: 30_000,
    staleTime: 0,
  });
}

export function useConversation(conversationId: string | undefined) {
  return useQuery({
    queryKey: ['conversations', conversationId],
    queryFn: async () => {
      const { data } = await api.get(`/v1/conversations/${conversationId}`);
      return data as Conversation;
    },
    enabled: !!conversationId,
    staleTime: 0,
  });
}

interface CreateConversationPayload {
  type: ConversationType;
  title?: string;
  avatar?: string;
  participant_ids: string[];
  contribution_group_id?: string;
  project_id?: string;
}

export function useCreateConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateConversationPayload) => {
      const { data } = await api.post('/v1/conversations', payload);
      return data as Conversation;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations'] }),
  });
}

interface UpdateConversationPayload {
  title?: string;
  avatar?: string;
  contribution_group_id?: string | null;
  project_id?: string | null;
  unlink?: boolean;
}

export function useUpdateConversation(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: UpdateConversationPayload) => {
      const { data } = await api.patch(`/v1/conversations/${conversationId}`, payload);
      return data as Conversation;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['conversations', conversationId] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}

export function useMarkConversationRead(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await api.post(`/v1/conversations/${conversationId}/read`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations'] }),
  });
}

export function useDeleteConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (conversationId: string) => {
      await api.delete(`/v1/conversations/${conversationId}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations'] }),
  });
}
