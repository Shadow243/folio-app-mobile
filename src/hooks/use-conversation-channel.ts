import { useEffect } from 'react';
import { InfiniteData, useQueryClient } from '@tanstack/react-query';

import { getEcho, initEcho } from '@/lib/echo';
import { ChatMessage, MessageReactionSummary, Poll } from '@/lib/types';

type MessagesData = InfiniteData<ChatMessage[], string | undefined>;

interface ReactionUpdatedPayload {
  message_id: string;
  reactions: MessageReactionSummary[];
}

interface ParticipantUpdatedPayload {
  action: 'invited' | 'joined' | 'declined' | 'removed' | 'left' | 'read';
}

/** S'abonne au canal temps réel d'une conversation tant que l'écran est ouvert. */
export function useConversationChannel(conversationId: string | undefined) {
  const qc = useQueryClient();

  useEffect(() => {
    if (!conversationId) return;

    const echo = getEcho() ?? initEcho();
    if (!echo) return;

    const channelName = `conversation.${conversationId}`;
    const channel = echo.private(channelName);

    channel.listen('.message.sent', (message: ChatMessage) => {
      qc.setQueryData<MessagesData>(['messages', conversationId], (old) => {
        if (!old) return old;
        // Éviter le doublon avec le message optimiste déjà réconcilié par useSendMessage
        // quand c'est moi l'expéditeur.
        if (old.pages.some((page) => page.some((m) => m.id === message.id))) {
          return old;
        }
        const pages = [...old.pages];
        pages[0] = [...pages[0], message];
        return { ...old, pages };
      });
      qc.invalidateQueries({ queryKey: ['conversations'] });
    });

    // Couvre à la fois l'édition d'un message et la "suppression pour tout le monde"
    // (qui, côté serveur, renvoie le même message rendu en tombeau) : dans les deux cas on
    // remplace simplement l'entrée existante par la version à jour.
    channel.listen('.message.updated', (message: ChatMessage) => {
      qc.setQueryData<MessagesData>(['messages', conversationId], (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) => page.map((m) => (m.id === message.id ? message : m))),
        };
      });
    });

    channel.listen('.message.reaction.updated', (payload: ReactionUpdatedPayload) => {
      qc.setQueryData<MessagesData>(['messages', conversationId], (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) =>
            page.map((m) => (m.id === payload.message_id ? { ...m, reactions: payload.reactions } : m))
          ),
        };
      });
    });

    channel.listen('.poll.vote.cast', (poll: Poll) => {
      qc.setQueryData<MessagesData>(['messages', conversationId], (old) => {
        if (!old) return old;
        return {
          ...old,
          pages: old.pages.map((page) =>
            page.map((m) => (m.poll?.id === poll.id ? { ...m, poll } : m))
          ),
        };
      });
    });

    channel.listen('.participant.updated', (_payload: ParticipantUpdatedPayload) => {
      qc.invalidateQueries({ queryKey: ['conversations', conversationId, 'participants'] });
      qc.invalidateQueries({ queryKey: ['conversations', conversationId] });
    });

    return () => {
      echo.leave(channelName);
    };
  }, [conversationId, qc]);
}
