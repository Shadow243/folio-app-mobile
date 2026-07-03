import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { Conversation } from '@/lib/types';
import { useAuthStore } from '@/store/auth.store';

interface ConversationListItemProps {
  conversation: Conversation;
  onPress: () => void;
}

export function ConversationListItem({ conversation, onPress }: ConversationListItemProps) {
  const C = useColors();
  const myId = useAuthStore((s) => s.user?.id);

  const otherParticipant = conversation.type === 'direct'
    ? conversation.participants?.find((p) => p.user_id !== myId)?.user
    : undefined;

  const title = conversation.type === 'direct'
    ? (otherParticipant?.full_name ?? 'Conversation')
    : (conversation.title ?? 'Groupe');

  const avatar = conversation.type === 'direct' ? otherParticipant?.avatar : conversation.avatar;

  const lastMessage = conversation.last_message;
  const preview = lastMessage
    ? lastMessage.type === 'poll'
      ? `${lastMessage.poll?.question ?? 'Sondage'}`
      : lastMessage.type === 'attachment'
        ? (lastMessage.attachment?.kind === 'image' ? '📷 Photo' : `📎 ${lastMessage.attachment?.filename ?? 'Document'}`)
        : lastMessage.type === 'share'
          ? `🔗 ${lastMessage.share?.name ?? 'Partage'}`
          : (lastMessage.body ?? '')
    : 'Aucun message';

  return (
    <TouchableOpacity onPress={onPress} style={[s.row, { borderBottomColor: C.border }]} activeOpacity={0.7}>
      <Avatar name={title} avatar={avatar} size={48} />
      <View style={{ flex: 1 }}>
        <View style={s.headerRow}>
          <ThemedText style={{ fontWeight: '700', fontSize: 15, color: C.text }} numberOfLines={1}>
            {title}
          </ThemedText>
          {(conversation.contribution_group || conversation.project) && (
            <Ionicons name="link-outline" size={14} color={C.textSecondary} />
          )}
        </View>
        <ThemedText style={{ fontSize: 13, color: C.textSecondary }} numberOfLines={1}>
          {preview}
        </ThemedText>
      </View>
      {conversation.unread_count > 0 && (
        <View style={[s.badge, { backgroundColor: C.accent }]}>
          <ThemedText style={{ fontSize: 11, fontWeight: '700', color: C.accentFg }}>
            {conversation.unread_count > 9 ? '9+' : conversation.unread_count}
          </ThemedText>
        </View>
      )}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
});
