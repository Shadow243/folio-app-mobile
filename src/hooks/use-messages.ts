import { InfiniteData, useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { api } from '@/lib/api';
import { ChatMessage, ShareableType } from '@/lib/types';
import { useAuthStore } from '@/store/auth.store';

const PAGE_SIZE = 30;

type MessagesData = InfiniteData<ChatMessage[], string | undefined>;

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
    // Toujours revérifier à l'ouverture de l'écran : le canal temps réel ne couvre que
    // les messages arrivés pendant qu'il était monté, pas ceux manqués entre-temps.
    staleTime: 0,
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

interface SendAttachmentPayload {
  type: 'attachment';
  attachment: {
    kind: 'image' | 'document';
    /** Data-URI base64 (ex: "data:image/jpeg;base64,...") */
    data: string;
    filename: string;
  };
}

interface SendSharePayload {
  type: 'share';
  share: {
    shareable_type: ShareableType;
    shareable_id: string;
  };
}

type SendMessagePayload = SendTextPayload | SendPollPayload | SendAttachmentPayload | SendSharePayload;

export function useSendMessage(conversationId: string) {
  const qc = useQueryClient();
  const me = useAuthStore((s) => s.user);

  return useMutation({
    mutationFn: async (payload: SendMessagePayload) => {
      const { data } = await api.post(`/v1/conversations/${conversationId}/messages`, payload);
      return data as ChatMessage;
    },
    onMutate: async (payload) => {
      // Sondages / pièces jointes / partages : pas d'aperçu optimiste fiable (données
      // construites côté serveur, ou upload potentiellement long), on se contente de
      // l'aller-retour réseau normal pour ces cas.
      if ('type' in payload && payload.type !== undefined) {
        return {};
      }

      await qc.cancelQueries({ queryKey: ['messages', conversationId] });
      const previous = qc.getQueryData<MessagesData>(['messages', conversationId]);
      const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const optimisticMessage: ChatMessage = {
        id: tempId,
        conversation_id: conversationId,
        sender_id: me?.id ?? '',
        sender: me ? { id: me.id, full_name: me.full_name, avatar: me.avatar } : undefined,
        type: 'text',
        type_label: 'Texte',
        body: (payload as SendTextPayload).body,
        poll: null,
        attachment: null,
        share: null,
        metadata: null,
        reactions: [],
        edited_at: null,
        created_at: new Date().toISOString(),
        pending: true,
      };

      qc.setQueryData<MessagesData>(['messages', conversationId], (old) => {
        if (!old) return { pages: [[optimisticMessage]], pageParams: [undefined] };
        const pages = [...old.pages];
        pages[0] = [...pages[0], optimisticMessage];
        return { ...old, pages };
      });

      return { previous, tempId };
    },
    onError: (_err, _payload, context) => {
      if (context?.previous) {
        qc.setQueryData(['messages', conversationId], context.previous);
      }
    },
    onSuccess: (data, _payload, context) => {
      qc.setQueryData<MessagesData>(['messages', conversationId], (old) => {
        if (!old) return old;
        const tempId = context?.tempId;
        if (!tempId) {
          // Sondage : simplement ajouter le message reçu à la dernière page.
          const pages = [...old.pages];
          pages[0] = [...pages[0], data];
          return { ...old, pages };
        }
        return {
          ...old,
          pages: old.pages.map((page) => page.map((m) => (m.id === tempId ? data : m))),
        };
      });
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
