import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { ChatInputBar } from '@/components/chat/chat-input-bar';
import { MessageBubble } from '@/components/chat/message-bubble';
import { PollCard } from '@/components/chat/poll-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useConversation, useMarkConversationRead } from '@/hooks/use-conversations';
import { useConversationChannel } from '@/hooks/use-conversation-channel';
import { flattenMessagePages, useMessages, useReactToMessage, useSendMessage, useUnreactToMessage } from '@/hooks/use-messages';
import { useCastVote, useClosePoll, useRetractVote } from '@/hooks/use-polls';
import { ChatMessage } from '@/lib/types';
import { useAuthStore } from '@/store/auth.store';

export default function ConversationScreen() {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const myId = useAuthStore((s) => s.user?.id);

  const { data: conversation } = useConversation(id);
  const messages = useMessages(id);
  const sendMessage = useSendMessage(id);
  const reactTo = useReactToMessage(id);
  const unreactTo = useUnreactToMessage(id);
  const castVote = useCastVote(id);
  const retractVote = useRetractVote(id);
  const closePoll = useClosePoll(id);
  const markRead = useMarkConversationRead(id);

  useConversationChannel(id);

  useEffect(() => {
    if (id) markRead.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const otherParticipant = conversation?.type === 'direct'
    ? conversation.participants?.find((p) => p.user_id !== myId)?.user
    : undefined;

  const title = conversation
    ? conversation.type === 'direct'
      ? (otherParticipant?.full_name ?? 'Conversation')
      : (conversation.title ?? 'Groupe')
    : '...';

  const avatar = conversation?.type === 'direct' ? otherParticipant?.avatar : conversation?.avatar;

  const orderedMessages = [...flattenMessagePages(messages.data?.pages)].reverse();

  // "Vu" : uniquement sur le tout dernier message que j'ai envoyé, quand tous les
  // autres participants actifs l'ont lu (last_read_at postérieur à son envoi).
  const lastMineMessage = orderedMessages.find((m) => m.sender_id === myId);
  const otherActiveParticipants = (conversation?.participants ?? []).filter(
    (p) => p.user_id !== myId && p.invitation_status === 'active'
  );
  const seenByOthers = !!lastMineMessage
    && otherActiveParticipants.length > 0
    && otherActiveParticipants.every((p) => p.last_read_at && new Date(p.last_read_at) >= new Date(lastMineMessage.created_at));

  function renderMessage({ item }: { item: ChatMessage }) {
    const isMine = item.sender_id === myId;
    const isLastMine = item.id === lastMineMessage?.id;

    const bubble = item.type === 'poll' && item.poll ? (
      <MessageBubble message={item} isMine={isMine} onReact={(emoji) => reactTo.mutate({ messageId: item.id, emoji })} onUnreact={() => unreactTo.mutate(item.id)}>
        <PollCard
          poll={item.poll}
          isOwner={item.poll.created_by === myId}
          onVote={(optionIds) => castVote.mutate({ messageId: item.id, optionIds })}
          onRetractVote={() => retractVote.mutate(item.id)}
          onClose={() => closePoll.mutate(item.id)}
        />
      </MessageBubble>
    ) : (
      <MessageBubble
        message={item}
        isMine={isMine}
        onReact={(emoji) => reactTo.mutate({ messageId: item.id, emoji })}
        onUnreact={() => unreactTo.mutate(item.id)}
      />
    );

    if (!isLastMine) {
      return bubble;
    }

    return (
      <View>
        {bubble}
        <ThemedText style={{ fontSize: 11, color: C.textSecondary, alignSelf: 'flex-end', marginRight: 4, marginTop: 2 }}>
          {seenByOthers ? 'Vu' : 'Envoyé'}
        </ThemedText>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.background }}>
      <Stack.Screen
        options={{
          headerTitle: () => (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Avatar name={title} avatar={avatar} size={32} />
              <ThemedText style={{ fontWeight: '700', fontSize: 16, color: C.text }} numberOfLines={1}>
                {title}
              </ThemedText>
            </View>
          ),
          headerRight: () => (
            <TouchableOpacity
              onPress={() => router.push({ pathname: '/(app)/conversation/create-poll', params: { conversationId: id } })}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="bar-chart-outline" size={22} color={C.text} />
            </TouchableOpacity>
          ),
        }}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={insets.top + 44}>
        <FlatList
          inverted
          data={orderedMessages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessage}
          contentContainerStyle={{ paddingHorizontal: Spacing.three, paddingVertical: Spacing.three, gap: 4 }}
          onEndReached={() => {
            if (messages.hasNextPage && !messages.isFetchingNextPage) {
              messages.fetchNextPage();
            }
          }}
          onEndReachedThreshold={0.3}
          ListFooterComponent={messages.isFetchingNextPage ? <ActivityIndicator color={C.accent} style={{ marginVertical: 12 }} /> : null}
        />

        <ChatInputBar
          sending={sendMessage.isPending}
          onSend={(body) => sendMessage.mutate({ body })}
          onCreatePoll={() => router.push({ pathname: '/(app)/conversation/create-poll', params: { conversationId: id } })}
        />
      </KeyboardAvoidingView>
    </View>
  );
}
