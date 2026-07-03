import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ConversationListItem } from '@/components/chat/conversation-list-item';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useConversations } from '@/hooks/use-conversations';
import { useColors } from '@/hooks/use-colors';

export default function ChatTab() {
  const C = useColors();
  const { data: conversations = [], isLoading, refetch } = useConversations();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.background }} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: Spacing.six }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.accent} colors={[C.accent]} />}>

        {/* Header */}
        <View style={s.header}>
          <ThemedText style={[s.title, { color: C.text }]}>Chat</ThemedText>
          <TouchableOpacity
            style={[s.addButton, { backgroundColor: C.accent }]}
            onPress={() => router.push('/(app)/conversation/new')}>
            <Ionicons name="add" size={20} color={C.accentFg} />
          </TouchableOpacity>
        </View>

        {/* Skeleton */}
        {isLoading && (
          <View style={{ paddingHorizontal: Spacing.three, gap: 16 }}>
            {[1, 2, 3].map((i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Skeleton width={48} height={48} borderRadius={24} />
                <View style={{ flex: 1, gap: 6 }}>
                  <Skeleton width="50%" height={14} />
                  <Skeleton width="80%" height={12} />
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Empty state */}
        {!isLoading && conversations.length === 0 && (
          <View style={[s.empty, { backgroundColor: C.surface, borderColor: C.border }]}>
            <View style={[s.emptyIcon, { backgroundColor: C.accent + '15' }]}>
              <Ionicons name="chatbubble-ellipses-outline" size={34} color={C.accent} />
            </View>
            <ThemedText type="smallBold" style={{ color: C.text }}>Aucune conversation</ThemedText>
            <ThemedText type="small" style={{ color: C.textSecondary, textAlign: 'center' }}>
              Démarrez une discussion privée ou un groupe pour coordonner vos cotisations et projets.
            </ThemedText>
          </View>
        )}

        {/* List */}
        {!isLoading && conversations.length > 0 && (
          <View>
            {conversations.map((conversation) => (
              <ConversationListItem
                key={conversation.id}
                conversation={conversation}
                onPress={() => router.push(`/(app)/conversation/${conversation.id}`)}
              />
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.three,
  },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  addButton: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  empty: {
    margin: Spacing.four,
    borderRadius: 20,
    padding: Spacing.five,
    alignItems: 'center',
    gap: Spacing.two,
    borderWidth: 1,
  },
  emptyIcon: { width: 72, height: 72, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
});
