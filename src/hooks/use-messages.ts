import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { ChatMessage } from '@/lib/types';

const PAGE_SIZE = 30;

export function useMessages(conversationId: string | undefined) {
  return useInfiniteQuery({
    queryKey: ['messages', conversationId],
    queryFn: async ({ pageParam }: { pageParam?: string }) => {
      const { data } = await api.get(`/v1/conversations/${conversationId}/messages`, {
        params: { limit: PAGE_SIZE, before: pageParam },
      });
      return (data?.data ?? []) as ChatMessage[];
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => (lastPage.length > 0 ? lastPage[0].id : undefined),
    enabled: !!conversationId,
  });
}

/** Aplati les pages (chacune triée du plus ancien au plus récent) en une seule liste chronologique. */
export function flattenMessagePages(pages: ChatMessage[][] | undefined): ChatMessage[] {
  if (!pages) return [];
  return [...pages].reverse().flat();
}

interface SendTextPayload {
  body: string;
}

interface SendPollPayload {
  type: 'poll';
  poll: {
    question: string;
    options: string[];
    allow_multiple?: boolean;
  };
}

export function useSendMessage(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: SendTextPayload | SendPollPayload) => {
      const { data } = await api.post(`/v1/conversations/${conversationId}/messages`, payload);
      return data as ChatMessage;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['messages', conversationId] });
      qc.invalidateQueries({ queryKey: ['conversations'] });
    },
  });
}

export function useDeleteMessage(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (messageId: string) => {
      await api.delete(`/v1/conversations/${conversationId}/messages/${messageId}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', conversationId] }),
  });
}

export function useReactToMessage(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ messageId, emoji }: { messageId: string; emoji: string }) => {
      await api.post(`/v1/conversations/${conversationId}/messages/${messageId}/react`, { emoji });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', conversationId] }),
  });
}

export function useUnreactToMessage(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (messageId: string) => {
      await api.delete(`/v1/conversations/${conversationId}/messages/${messageId}/react`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', conversationId] }),
  });
}
