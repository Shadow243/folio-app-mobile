import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { getEcho, initEcho } from '@/lib/echo';
import { useAuthStore } from '@/store/auth.store';

/**
 * Abonnement permanent au canal privé de l'utilisateur, pour toute la durée de la
 * session : rafraîchit la liste des conversations dès qu'il est ajouté à une nouvelle
 * discussion (ConversationCreated), sans attendre un refetch manuel.
 */
export function useUserChannel() {
  const userId = useAuthStore((s) => s.user?.id);
  const qc = useQueryClient();

  useEffect(() => {
    if (!userId) return;

    const echo = getEcho() ?? initEcho();
    if (!echo) return;

    const channelName = `App.Models.User.${userId}`;
    const channel = echo.private(channelName);

    channel.listen('.conversation.created', () => {
      qc.invalidateQueries({ queryKey: ['conversations'] });
      qc.invalidateQueries({ queryKey: ['conversation-invitations'] });
    });

    return () => {
      echo.leave(channelName);
    };
  }, [userId, qc]);
}
