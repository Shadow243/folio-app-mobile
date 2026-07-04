import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
// API historique (readAsStringAsync) : la nouvelle API expo-file-system (classes File/Directory)
// n'expose pas de conversion base64 directe, contrairement à ce sous-chemin de compatibilité.
import * as FileSystem from 'expo-file-system/legacy';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Platform, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '@/components/avatar';
import { AttachmentBubble } from '@/components/chat/attachment-bubble';
import { AttachmentMenu } from '@/components/chat/attachment-menu';
import { ChatInputBar } from '@/components/chat/chat-input-bar';
import { MessageBubble } from '@/components/chat/message-bubble';
import { PollCard } from '@/components/chat/poll-card';
import { ReplyEditBar } from '@/components/chat/reply-edit-bar';
import { ShareCard } from '@/components/chat/share-card';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useConversation, useMarkConversationRead } from '@/hooks/use-conversations';
import { useConversationChannel } from '@/hooks/use-conversation-channel';
import {
  flattenMessagePages,
  useDeleteMessage,
  useDeleteMessageForMe,
  useEditMessage,
  useMessages,
  useReactToMessage,
  useSendMessage,
  useUnreactToMessage,
} from '@/hooks/use-messages';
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
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [attachmentMenuVisible, setAttachmentMenuVisible] = useState(false);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const { data: conversation } = useConversation(id);
  const messages = useMessages(id);
  const sendMessage = useSendMessage(id);
  const editMessage = useEditMessage(id);
  const deleteForEveryone = useDeleteMessage(id);
  const deleteForMe = useDeleteMessageForMe(id);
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

    // Une seule citation (sur la première photo envoyée) si plusieurs sont sélectionnées.
    const replyToId = replyingTo?.id;
    const replyToPreview = replyingTo ?? undefined;
    setReplyingTo(null);

    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) return;

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.6,
        allowsMultipleSelection: true,
        selectionLimit: 10,
      });
      if (result.canceled || result.assets.length === 0) return;

      // Envoyées séquentiellement (une par une, chacune attendue) plutôt qu'en parallèle :
      // garantit l'ordre d'affichage et évite de saturer le serveur si plusieurs photos
      // sont sélectionnées d'un coup.
      for (let i = 0; i < result.assets.length; i++) {
        const asset = result.assets[i];

        // Redimensionner comme WhatsApp : une photo de smartphone (souvent 3000-4000px de
        // large) stockée telle quelle pèse plusieurs Mo pour un aperçu affiché à 240px.
        // On ramène le plus grand côté à 1280px avant même la compression JPEG.
        const maxDimension = 1280;
        const needsResize = (asset.width ?? 0) > maxDimension || (asset.height ?? 0) > maxDimension;
        const resizeAction = needsResize
          ? [asset.width >= asset.height ? { resize: { width: maxDimension } } : { resize: { height: maxDimension } }]
          : [];

        // Re-encoder systématiquement en JPEG : les photos iOS sont souvent au format HEIC,
        // que la plupart des appareils Android ne savent pas afficher. Un aller-retour par
        // manipulateAsync (même sans transformation) force un vrai ré-encodage portable.
        const converted = await manipulateAsync(asset.uri, resizeAction, {
          compress: 0.7,
          format: SaveFormat.JPEG,
          base64: true,
        });
        if (!converted.base64) continue;

        await sendMessage.mutateAsync({
          type: 'attachment',
          attachment: {
            kind: 'image',
            data: `data:image/jpeg;base64,${converted.base64}`,
            filename: 'photo.jpg',
          },
          reply_to_message_id: i === 0 ? replyToId : undefined,
          _replyToPreview: i === 0 ? replyToPreview : undefined,
        });
      }
    } finally {
      isPickingRef.current = false;
    }
  }

  async function handlePickDocument() {
    if (isPickingRef.current) return;
    isPickingRef.current = true;

    const replyToId = replyingTo?.id;
    const replyToPreview = replyingTo ?? undefined;
    setReplyingTo(null);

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
        reply_to_message_id: replyToId,
        _replyToPreview: replyToPreview,
      });
    } catch (e) {
      Alert.alert('Erreur', getErrorMessage(e));
    } finally {
      isPickingRef.current = false;
    }
  }

  function handleRetry(message: ChatMessage) {
    const replyToId = message.reply_to?.id;

    if (message.type === 'attachment' && message.attachment) {
      // La data-URI locale reste dans `attachment.url` après un échec (jamais remplacée
      // par l'URL serveur), on peut donc simplement la renvoyer telle quelle.
      sendMessage.mutate({
        type: 'attachment',
        attachment: {
          kind: message.attachment.kind,
          data: message.attachment.url,
          filename: message.attachment.filename ?? 'fichier',
        },
        reply_to_message_id: replyToId,
        _retryId: message.id,
      });
    } else {
      sendMessage.mutate({ body: message.body ?? '', reply_to_message_id: replyToId, _retryId: message.id });
    }
  }

  function handleReply(message: ChatMessage) {
    setEditingMessage(null);
    setReplyingTo(message);
  }

  function handleEdit(message: ChatMessage) {
    setReplyingTo(null);
    setEditingMessage(message);
  }

  function handleDeleteRequest(message: ChatMessage) {
    const isMine = message.sender_id === myId;

    Alert.alert('Supprimer le message', undefined, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer pour moi', onPress: () => deleteForMe.mutate(message.id) },
      ...(isMine
        ? [
            {
              text: 'Supprimer pour tout le monde',
              style: 'destructive' as const,
              onPress: () => deleteForEveryone.mutate(message.id),
            },
          ]
        : []),
    ]);
  }

  async function handleRefresh() {
    setRefreshing(true);
    await messages.refetch();
    setRefreshing(false);
  }

  // Appui sur la citation d'un message : défile jusqu'au message original (comme
  // WhatsApp) et le met brièvement en surbrillance. Ne fait rien s'il n'est pas dans les
  // pages déjà chargées (trop ancien, pas encore paginé).
  function handleJumpToMessage(messageId: string) {
    const index = orderedMessages.findIndex((m) => m.id === messageId);
    if (index === -1) return;

    listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });

    setHighlightedId(messageId);
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => setHighlightedId(null), 1500);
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
      content = (
        <AttachmentBubble
          attachment={item.attachment}
          isMine={isMine}
          pending={item.pending}
          failed={item.failed}
          onRetry={() => handleRetry(item)}
        />
      );
    } else if (item.type === 'share' && item.share) {
      content = <ShareCard share={item.share} />;
    }

    const bubble = (
      <MessageBubble
        message={item}
        isMine={isMine}
        onReact={(emoji) => reactTo.mutate({ messageId: item.id, emoji })}
        onUnreact={() => unreactTo.mutate(item.id)}
        onRetry={() => handleRetry(item)}
        onReply={() => handleReply(item)}
        onEdit={() => handleEdit(item)}
        onDelete={() => handleDeleteRequest(item)}
        onJumpToMessage={handleJumpToMessage}
        highlighted={item.id === highlightedId}>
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
          ref={listRef}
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
          // Sur une liste inversée, le geste "tirer vers le bas" au niveau des messages les
          // plus récents (visuellement en bas) correspond au tout début du contenu réel —
          // c'est là que RefreshControl s'accroche, distinct de l'onEndReached ci-dessus qui
          // charge les messages plus anciens en remontant.
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={C.accent} colors={[C.accent]} />
          }
          onScrollToIndexFailed={(info) => {
            listRef.current?.scrollToOffset({ offset: info.averageItemLength * info.index, animated: false });
            setTimeout(() => {
              listRef.current?.scrollToIndex({ index: info.index, animated: true, viewPosition: 0.5 });
            }, 100);
          }}
        />

        {(replyingTo || editingMessage) && (
          <ReplyEditBar
            mode={editingMessage ? 'edit' : 'reply'}
            message={(editingMessage ?? replyingTo)!}
            onCancel={() => {
              setReplyingTo(null);
              setEditingMessage(null);
            }}
          />
        )}

        <ChatInputBar
          sending={sendMessage.isPending}
          editingMessageId={editingMessage?.id}
          editingInitialBody={editingMessage?.body ?? undefined}
          onSubmitEdit={(body) => {
            if (!editingMessage) return;
            editMessage.mutate({ messageId: editingMessage.id, body });
            setEditingMessage(null);
          }}
          onSend={(body) => {
            sendMessage.mutate({ body, reply_to_message_id: replyingTo?.id, _replyToPreview: replyingTo ?? undefined });
            setReplyingTo(null);
          }}
          onOpenAttachmentMenu={() => setAttachmentMenuVisible(true)}
        />
      </KeyboardAvoidingView>

      <AttachmentMenu
        visible={attachmentMenuVisible}
        onClose={() => setAttachmentMenuVisible(false)}
        onPickImage={handlePickImage}
        onPickDocument={handlePickDocument}
        onCreatePoll={handleCreatePoll}
        onShare={handleShare}
      />
    </View>
  );
}
