import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
// API historique (readAsStringAsync) : la nouvelle API expo-file-system (classes File/Directory)
// n'expose pas de conversion base64 directe, contrairement à ce sous-chemin de compatibilité.
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { ReactNode, useEffect, useRef } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { AttachmentBubble } from '@/components/chat/attachment-bubble';
import { ChatInputBar } from '@/components/chat/chat-input-bar';
import { MessageBubble } from '@/components/chat/message-bubble';
import { PollCard } from '@/components/chat/poll-card';
import { ShareCard } from '@/components/chat/share-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useConversation, useMarkConversationRead } from '@/hooks/use-conversations';
import { useConversationChannel } from '@/hooks/use-conversation-channel';
import { flattenMessagePages, useMessages, useReactToMessage, useSendMessage, useUnreactToMessage } from '@/hooks/use-messages';
import { useCastVote, useClosePoll, useRetractVote } from '@/hooks/use-polls';
import { getErrorMessage } from '@/lib/api';
import { ChatMessage } from '@/lib/types';
import { useAuthStore } from '@/store/auth.store';

export default function ConversationScreen() {
  const C = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const myId = useAuthStore((s) => s.user?.id);
  const isPickingRef = useRef(false);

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

  async function handlePickImage() {
    // Empêche un double-tap (ou un double montage de l'AttachmentMenu) de lancer deux
    // sélecteurs natifs en parallèle, ce qui fait planter le module natif sous-jacent.
    if (isPickingRef.current) return;
    isPickingRef.current = true;

    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return;

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        base64: true,
      });
      if (result.canceled || !result.assets[0]?.base64) return;

      const asset = result.assets[0];
      const mime = asset.mimeType ?? 'image/jpeg';

      sendMessage.mutate({
        type: 'attachment',
        attachment: {
          kind: 'image',
          data: `data:${mime};base64,${asset.base64}`,
          filename: asset.fileName ?? 'photo.jpg',
        },
      });
    } finally {
      isPickingRef.current = false;
    }
  }

  async function handlePickDocument() {
    if (isPickingRef.current) return;
    isPickingRef.current = true;

    try {
      const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (result.canceled || !result.assets[0]) return;

      const asset = result.assets[0];
      const base64 = await FileSystem.readAsStringAsync(asset.uri, { encoding: 'base64' });
      const mime = asset.mimeType ?? 'application/octet-stream';

      sendMessage.mutate({
        type: 'attachment',
        attachment: {
          kind: 'document',
          data: `data:${mime};base64,${base64}`,
          filename: asset.name,
        },
      });
    } catch (e) {
      Alert.alert('Erreur', getErrorMessage(e));
    } finally {
      isPickingRef.current = false;
    }
  }

  function handleShare() {
    router.push({ pathname: '/(app)/conversation/share', params: { conversationId: id } });
  }

  function handleCreatePoll() {
    router.push({ pathname: '/(app)/conversation/create-poll', params: { conversationId: id } });
  }

  function renderMessage({ item }: { item: ChatMessage }) {
    const isMine = item.sender_id === myId;
    const isLastMine = item.id === lastMineMessage?.id;

    let content: ReactNode;
    if (item.type === 'poll' && item.poll) {
      content = (
        <PollCard
          poll={item.poll}
          isOwner={item.poll.created_by === myId}
          onVote={(optionIds) => castVote.mutate({ messageId: item.id, optionIds })}
          onRetractVote={() => retractVote.mutate(item.id)}
          onClose={() => closePoll.mutate(item.id)}
        />
      );
    } else if (item.type === 'attachment' && item.attachment) {
      content = <AttachmentBubble attachment={item.attachment} />;
    } else if (item.type === 'share' && item.share) {
      content = <ShareCard share={item.share} />;
    }

    const bubble = (
      <MessageBubble
        message={item}
        isMine={isMine}
        onReact={(emoji) => reactTo.mutate({ messageId: item.id, emoji })}
        onUnreact={() => unreactTo.mutate(item.id)}>
        {content}
      </MessageBubble>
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
          onPickImage={handlePickImage}
          onPickDocument={handlePickDocument}
          onCreatePoll={handleCreatePoll}
          onShare={handleShare}
        />
      </KeyboardAvoidingView>
    </View>
  );
}
