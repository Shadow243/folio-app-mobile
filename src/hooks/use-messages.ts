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

/** Même logique de résumé que MessageResource::buildReplyPreview côté serveur, pour
    l'aperçu optimiste affiché avant confirmation. */
export function buildReplyPreviewText(message: ChatMessage): string {
  if (message.is_deleted) return 'Message supprimé';

  switch (message.type) {
    case 'poll':
      return `📊 ${message.poll?.question ?? 'Sondage'}`;
    case 'attachment':
      return message.attachment?.kind === 'image' ? '📷 Photo' : `📎 ${message.attachment?.filename ?? 'Document'}`;
    case 'share':
      return `🔗 ${message.share?.name ?? 'Partage'}`;
    default:
      return (message.body ?? '').slice(0, 80);
  }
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

type SendMessagePayload = (SendTextPayload | SendPollPayload | SendAttachmentPayload | SendSharePayload) & {
  reply_to_message_id?: string;
};

/** Ajouté en interne pour permettre un "retry" qui remplace le message en échec plutôt que
    d'en créer un nouveau, et pour construire l'aperçu de citation optimiste. */
type SendMessageInput = SendMessagePayload & { _retryId?: string; _replyToPreview?: ChatMessage };

export function useSendMessage(conversationId: string) {
  const qc = useQueryClient();
  const me = useAuthStore((s) => s.user);

  return useMutation({
    mutationFn: async (payload: SendMessageInput) => {
      const { _retryId, _replyToPreview, ...body } = payload;
      // Une pièce jointe encodée en base64 peut peser plusieurs Mo et dépasser largement
      // le timeout par défaut (15s) sur une connexion mobile lente ; on l'assouplit ici
      // uniquement pour l'envoi de message, sans affecter les autres requêtes de l'app.
      const timeout = 'type' in body && body.type === 'attachment' ? 60000 : undefined;
      const { data } = await api.post(`/v1/conversations/${conversationId}/messages`, body, { timeout });
      return data as ChatMessage;
    },
    onMutate: async (payload) => {
      // Sondages / partages : pas d'aperçu optimiste fiable (données construites côté
      // serveur), on se contente de l'aller-retour réseau normal pour ces cas. Le texte et
      // les pièces jointes (photo avec loader façon WhatsApp) ont un aperçu optimiste.
      if ('type' in payload && payload.type !== undefined && payload.type !== 'attachment') {
        return {};
      }

      await qc.cancelQueries({ queryKey: ['messages', conversationId] });
      const previous = qc.getQueryData<MessagesData>(['messages', conversationId]);
      const tempId = payload._retryId ?? `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;

      const isAttachment = 'type' in payload && payload.type === 'attachment';

      const optimisticMessage: ChatMessage = {
        id: tempId,
        conversation_id: conversationId,
        sender_id: me?.id ?? '',
        sender: me ? { id: me.id, full_name: me.full_name, avatar: me.avatar } : undefined,
        type: isAttachment ? 'attachment' : 'text',
        type_label: isAttachment ? 'Pièce jointe' : 'Texte',
        body: isAttachment ? null : (payload as SendTextPayload).body,
        poll: null,
        attachment: isAttachment
          ? {
              // La data-URI base64 sert directement d'aperçu local le temps de l'envoi :
              // <Image> l'affiche sans requête réseau, pas besoin d'attendre l'URL serveur.
              kind: (payload as SendAttachmentPayload).attachment.kind,
              url: (payload as SendAttachmentPayload).attachment.data,
              filename: (payload as SendAttachmentPayload).attachment.filename,
              mime: null,
              size: null,
            }
          : null,
        share: null,
        // Sur un retry, on ne redonne pas forcément le message original complet : on retombe
        // alors sur la citation déjà affichée par le message en échec qu'on remplace.
        reply_to: payload._replyToPreview
          ? {
              id: payload._replyToPreview.id,
              sender_name: payload._replyToPreview.sender?.full_name ?? null,
              type: payload._replyToPreview.type,
              preview: buildReplyPreviewText(payload._replyToPreview),
            }
          : (previous?.pages.flat().find((m) => m.id === tempId)?.reply_to ?? null),
        metadata: null,
        reactions: [],
        edited_at: null,
        created_at: new Date().toISOString(),
        pending: true,
        failed: false,
      };

      qc.setQueryData<MessagesData>(['messages', conversationId], (old) => {
        if (!old) return { pages: [[optimisticMessage]], pageParams: [undefined] };
        const pages = [...old.pages];
        const alreadyPresent = pages[0].some((m) => m.id === tempId);
        pages[0] = alreadyPresent
          ? pages[0].map((m) => (m.id === tempId ? optimisticMessage : m))
          : [...pages[0], optimisticMessage];
        return { ...old, pages };
      });

      return { previous, tempId };
    },
    onError: (_err, _payload, context) => {
      const tempId = context?.tempId;

      // Sondage/partage (pas d'aperçu optimiste) : rien à afficher en échec, on annule juste.
      if (!tempId) {
        if (context?.previous) {
          qc.setQueryData(['messages', conversationId], context.previous);
        }
        return;
      }

      // Texte/pièce jointe : garder le message visible mais le marquer en échec (comme
      // Telegram), plutôt que de le faire disparaître — l'utilisateur peut le retenter.
      qc.setQueryData<MessagesData>(['messages', conversationId], (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) =>
            page.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m))
          ),
        };
      });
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

export function useEditMessage(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ messageId, body }: { messageId: string; body: string }) => {
      const { data } = await api.patch(`/v1/conversations/${conversationId}/messages/${messageId}`, { body });
      return data as ChatMessage;
    },
    onSuccess: (data) => {
      qc.setQueryData<MessagesData>(['messages', conversationId], (old) => {
        if (!old) return old;
        return { ...old, pages: old.pages.map((page) => page.map((m) => (m.id === data.id ? data : m))) };
      });
    },
  });
}

/** "Supprimer pour tout le monde" : réservé à l'expéditeur, transforme le message en
    tombeau pour tous les participants (géré côté serveur). */
export function useDeleteMessage(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (messageId: string) => {
      await api.delete(`/v1/conversations/${conversationId}/messages/${messageId}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['messages', conversationId] }),
  });
}

/** "Supprimer pour moi" : masque le message uniquement dans ma vue, sans affecter les
    autres participants ni laisser de tombeau visible pour eux. */
export function useDeleteMessageForMe(conversationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (messageId: string) => {
      await api.delete(`/v1/conversations/${conversationId}/messages/${messageId}/mine`);
    },
    onSuccess: (_data, messageId) => {
      qc.setQueryData<MessagesData>(['messages', conversationId], (old) => {
        if (!old) return old;
        return { ...old, pages: old.pages.map((page) => page.filter((m) => m.id !== messageId)) };
      });
    },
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
