import { useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { Poll } from '@/lib/types';

export function useCastVote(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ messageId, optionIds }: { messageId: string; optionIds: string[] }) => {
      const { data } = await api.post(
        `/v1/conversations/${conversationId}/messages/${messageId}/poll/vote`,
        { option_ids: optionIds },
      );
      return data as Poll;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', conversationId] }),
  });
}

export function useRetractVote(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (messageId: string) => {
      const { data } = await api.delete(
        `/v1/conversations/${conversationId}/messages/${messageId}/poll/vote`,
      );
      return data as Poll;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', conversationId] }),
  });
}

export function useClosePoll(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (messageId: string) => {
      const { data } = await api.post(
        `/v1/conversations/${conversationId}/messages/${messageId}/poll/close`,
      );
      return data as Poll;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', conversationId] }),
  });
}
