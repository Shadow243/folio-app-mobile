import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { ConversationParticipant } from '@/lib/types';

function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === 'object' && 'data' in res) {
    const d = (res as { data: unknown }).data;
    if (Array.isArray(d)) return d as T[];
  }
  return [];
}

export function useParticipants(conversationId: string | undefined) {
  return useQuery({
    queryKey: ['conversations', conversationId, 'participants'],
    queryFn: async () => {
      const { data } = await api.get(`/v1/conversations/${conversationId}/participants`);
      return extractList<ConversationParticipant>(data);
    },
    enabled: !!conversationId,
  });
}

export function useInviteParticipants(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (userIds: string[]) => {
      const { data } = await api.post(`/v1/conversations/${conversationId}/participants`, {
        user_ids: userIds,
      });
      return extractList<ConversationParticipant>(data);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['conversations', conversationId, 'participants'] });
      qc.invalidateQueries({ queryKey: ['conversations', conversationId] });
    },
  });
}

export function useRemoveParticipant(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      await api.delete(`/v1/conversations/${conversationId}/participants/${userId}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations', conversationId, 'participants'] }),
  });
}

export function useLeaveConversation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (conversationId: string) => {
      await api.delete(`/v1/conversations/${conversationId}/leave`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations'] }),
  });
}

export function useMyConversationInvitations() {
  return useQuery({
    queryKey: ['conversation-invitations'],
    queryFn: async () => {
      const { data } = await api.get('/v1/conversation-invitations');
      return extractList<ConversationParticipant>(data);
    },
  });
}

export function useAcceptConversationInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (participantId: string) => {
      await api.post(`/v1/conversation-participants/${participantId}/accept`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['conversation-invitations'] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}

export function useDeclineConversationInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (participantId: string) => {
      await api.post(`/v1/conversation-participants/${participantId}/decline`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversation-invitations'] }),
  });
}
