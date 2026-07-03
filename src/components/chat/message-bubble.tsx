import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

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
  children?: React.ReactNode;
}

export function MessageBubble({ message, isMine, onReact, onUnreact, children }: MessageBubbleProps) {
  const C = useColors();
  const [showReactions, setShowReactions] = useState(false);

  const myReaction = message.reactions.find((r) => r.reacted_by_me);

  function handleQuickReact(emoji: string) {
    setShowReactions(false);
    if (myReaction?.emoji === emoji) {
      onUnreact();
    } else {
      onReact(emoji);
    }
  }

  return (
    <View style={[s.wrapper, isMine ? s.wrapperMine : s.wrapperTheirs]}>
      {!isMine && message.sender && (
        <ThemedText style={[s.senderName, { color: C.textSecondary }]}>{message.sender.full_name}</ThemedText>
      )}

      <Pressable
        onLongPress={() => setShowReactions((v) => !v)}
        style={[
          s.bubble,
          isMine
            ? { backgroundColor: C.accent, borderBottomRightRadius: 4 }
            : { backgroundColor: C.surface, borderColor: C.border, borderWidth: 1, borderBottomLeftRadius: 4 },
          message.pending && { opacity: 0.55 },
        ]}>
        {children ?? <ThemedText style={{ color: isMine ? C.accentFg : C.text }}>{message.body}</ThemedText>}
      </Pressable>

      {message.reactions.length > 0 && (
        <View style={[s.reactionsRow, { alignSelf: isMine ? 'flex-end' : 'flex-start' }]}>
          {message.reactions.map((r) => (
            <Pressable
              key={r.emoji}
              onPress={() => (r.reacted_by_me ? onUnreact() : onReact(r.emoji))}
              style={[
                s.reactionChip,
                { backgroundColor: C.surface, borderColor: r.reacted_by_me ? C.accent : C.border },
              ]}>
              <ThemedText style={{ fontSize: 12, color: C.text }}>
                {r.emoji} {r.count}
              </ThemedText>
            </Pressable>
          ))}
        </View>
      )}

      {showReactions && (
        <View style={{ alignSelf: isMine ? 'flex-end' : 'flex-start' }}>
          <ReactionBar onSelect={handleQuickReact} />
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
  reactionsRow: { flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  reactionChip: { flexDirection: 'row', borderRadius: 12, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
});
