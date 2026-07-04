import { Ionicons } from '@expo/vector-icons';
import { cloneElement, ComponentProps, isValidElement, ReactElement, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { AttachmentBubble } from '@/components/chat/attachment-bubble';
import { MessageActions } from '@/components/chat/message-actions';
import { ReactionBar } from '@/components/chat/reaction-bar';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { ChatMessage } from '@/lib/types';

interface MessageBubbleProps {
  message: ChatMessage;
  isMine: boolean;
  onReact: (emoji: string) => void;
  onUnreact: () => void;
  onRetry?: () => void;
  onReply?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  /** Appui sur la citation en haut du message : fait défiler jusqu'au message original. */
  onJumpToMessage?: (messageId: string) => void;
  /** Brève mise en surbrillance après un saut vers ce message (façon WhatsApp). */
  highlighted?: boolean;
  children?: React.ReactNode;
}

export function MessageBubble({
  message,
  isMine,
  onReact,
  onUnreact,
  onRetry,
  onReply,
  onEdit,
  onDelete,
  onJumpToMessage,
  highlighted,
  children,
}: MessageBubbleProps) {
  const C = useColors();
  const [showActions, setShowActions] = useState(false);

  const myReaction = message.reactions.find((r) => r.reacted_by_me);
  // Les images se collent aux bords du bulletin (comme WhatsApp) : pas de fond ni de
  // padding qui laisseraient un cadre vide autour de la photo.
  const isMedia = message.type === 'attachment' && message.attachment?.kind === 'image';
  // Pas de menu contextuel (réactions/répondre/modifier/supprimer) sur un message pas
  // encore confirmé, en échec, ou déjà un tombeau — rien de cohérent à faire dessus.
  const canInteract = !message.pending && !message.failed && !message.is_deleted;

  function handleQuickReact(emoji: string) {
    setShowActions(false);
    if (myReaction?.emoji === emoji) {
      onUnreact();
    } else {
      onReact(emoji);
    }
  }

  function toggleActions() {
    if (!canInteract) return;
    setShowActions((v) => !v);
  }

  function handleReply() {
    setShowActions(false);
    onReply?.();
  }

  function handleEdit() {
    setShowActions(false);
    onEdit?.();
  }

  function handleDelete() {
    setShowActions(false);
    onDelete?.();
  }

  // AttachmentBubble rend son propre TouchableOpacity pour l'image : un appui long dessus
  // est intercepté par ce Touchable interne et ne remonte jamais jusqu'au Pressable
  // englobant, donc les réactions ne s'ouvraient jamais sur une image. On lui transmet
  // directement le handler pour qu'il le pose sur ses propres éléments tactiles.
  const content =
    isValidElement(children) && children.type === AttachmentBubble
      ? cloneElement(children as ReactElement<ComponentProps<typeof AttachmentBubble>>, {
          onLongPress: toggleActions,
        })
      : children;

  if (message.is_deleted) {
    return (
      <View style={[s.wrapper, isMine ? s.wrapperMine : s.wrapperTheirs]}>
        <View style={[s.bubble, s.deletedBubble, { borderColor: C.border }]}>
          <Ionicons name="ban-outline" size={14} color={C.textSecondary} />
          <ThemedText style={{ color: C.textSecondary, fontStyle: 'italic' }}>Message supprimé</ThemedText>
        </View>
      </View>
    );
  }

  return (
    <View style={[s.wrapper, isMine ? s.wrapperMine : s.wrapperTheirs]}>
      {!isMine && message.sender && (
        <ThemedText style={[s.senderName, { color: C.textSecondary }]}>{message.sender.full_name}</ThemedText>
      )}

      <Pressable
        onLongPress={toggleActions}
        style={[
          isMedia ? s.bubbleMedia : s.bubble,
          !isMedia && (isMine
            ? { backgroundColor: C.accent, borderBottomRightRadius: 4 }
            : { backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderBottomLeftRadius: 4 }),
          message.pending && { opacity: 0.55 },
          highlighted && s.highlighted,
        ]}>
        {message.reply_to && (
          <Pressable
            onPress={() => onJumpToMessage?.(message.reply_to!.id)}
            onLongPress={toggleActions}
            style={[
              s.quote,
              {
                borderLeftColor: isMine ? C.accentFg : C.accent,
                backgroundColor: isMine ? '#00000022' : C.background,
              },
            ]}>
            <ThemedText
              numberOfLines={1}
              style={{ fontWeight: '700', fontSize: 12, color: isMine ? C.accentFg : C.accent }}>
              {message.reply_to.sender_name ?? 'Message'}
            </ThemedText>
            <ThemedText
              numberOfLines={1}
              style={{ fontSize: 12, color: isMine ? C.accentFg : C.textSecondary, opacity: 0.85 }}>
              {message.reply_to.preview}
            </ThemedText>
          </Pressable>
        )}

        {content ?? <ThemedText style={{ color: isMine ? C.accentFg : C.text }}>{message.body}</ThemedText>}

        {!!message.edited_at && (
          <ThemedText style={{ fontSize: 10, color: isMine ? C.accentFg : C.textSecondary, opacity: 0.7 }}>
            Modifié
          </ThemedText>
        )}
      </Pressable>

      {/* Statut d'envoi façon Telegram : les pièces jointes affichent déjà leur propre
          statut (loader/coche sur l'image), on ne le duplique que pour le texte ici. */}
      {isMine && message.type !== 'attachment' && (message.pending || message.failed) && (
        <Pressable
          disabled={!message.failed}
          onPress={onRetry}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
          {message.pending && (
            <>
              <ActivityIndicator size="small" color={C.textSecondary} />
              <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>Envoi...</ThemedText>
            </>
          )}
          {message.failed && (
            <>
              <Ionicons name="alert-circle" size={13} color="#d33" />
              <ThemedText style={{ fontSize: 11, color: '#d33' }}>Échec — réessayer</ThemedText>
            </>
          )}
        </Pressable>
      )}

      {message.reactions.length > 0 && (
        <View style={[s.reactionsRow, { alignSelf: isMine ? 'flex-end' : 'flex-start' }]}>
          {message.reactions.map((r) => (
            <Pressable
              key={r.emoji}
              onPress={() => (r.reacted_by_me ? onUnreact() : onReact(r.emoji))}
              style={[
                s.reactionChip,
                { backgroundColor: r.reacted_by_me ? C.accent + '25' : C.surface },
              ]}>
              <ThemedText style={{ fontSize: 12, color: C.text }}>
                {r.emoji} {r.count}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      )}

      {showActions && (
        <View style={{ flexDirection: 'row', gap: 6, alignSelf: isMine ? 'flex-end' : 'flex-start' }}>
          <ReactionBar onSelect={handleQuickReact} />
          <MessageActions
            onReply={handleReply}
            onEdit={isMine && message.type === 'text' ? handleEdit : undefined}
            onDelete={handleDelete}
          />
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrapper: { maxWidth: '80%', marginVertical: 4, gap: 4 },
  wrapperMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  wrapperTheirs: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  senderName: { fontSize: 11, marginLeft: 8 },
  bubble: { borderRadius: 18, paddingHorizontal: Spacing.three, paddingVertical: 10 },
  highlighted: { borderWidth: 2, borderColor: '#F2C94C' },
  bubbleMedia: { borderRadius: 14, overflow: 'hidden' },
  deletedBubble: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1 },
  quote: { borderLeftWidth: 3, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 6 },
  reactionsRow: { flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  reactionChip: { flexDirection: 'row', borderRadius: 12, paddingHorizontal: 8, paddingVertical: 2 },
});
