import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ParticipantPicker } from '@/components/chat/participant-picker';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useCreateConversation } from '@/hooks/use-conversations';
import { UserSearchResult } from '@/hooks/use-user-search';
import { getErrorMessage } from '@/lib/api';
import { ConversationType } from '@/lib/types';

export default function NewConversationScreen() {
  const C = useColors();
  const create = useCreateConversation();
  const [type, setType] = useState<ConversationType>('direct');
  const [title, setTitle] = useState('');
  const [participants, setParticipants] = useState<UserSearchResult[]>([]);

  async function handleCreate() {
    if (participants.length === 0) {
      Alert.alert('Participants requis', 'Ajoutez au moins une personne.');
      return;
    }
    if (type === 'group' && !title.trim()) {
      Alert.alert('Titre requis', 'Donnez un nom à votre groupe.');
      return;
    }

    try {
      const conversation = await create.mutateAsync({
        type,
        title: type === 'group' ? title.trim() : undefined,
        participant_ids: participants.map((u) => u.id),
      });
      router.replace(`/(app)/conversation/${conversation.id}`);
    } catch (e) {
      Alert.alert('Erreur', getErrorMessage(e));
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.background }} edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: 'Nouvelle discussion' }} />

      <ScrollView contentContainerStyle={{ padding: Spacing.four, gap: Spacing.three }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {(['direct', 'group'] as const).map((t) => (
            <TouchableOpacity
              key={t}
              activeOpacity={0.8}
              onPress={() => setType(t)}
              style={{
                flex: 1,
                paddingVertical: 12,
                borderRadius: 14,
                alignItems: 'center',
                borderWidth: 1,
                backgroundColor: type === t ? C.accent : C.surface,
                borderColor: type === t ? C.accent : C.border,
              }}>
              <ThemedText style={{ fontWeight: '700', color: type === t ? C.accentFg : C.text }}>
                {t === 'direct' ? 'Discussion privée' : 'Groupe'}
              </ThemedText>
            </TouchableOpacity>
          ))}
        </View>

        {type === 'group' && (
          <AuthInput label="Nom du groupe" value={title} onChangeText={setTitle} placeholder="Ex : Vacances entre amis" />
        )}

        <View>
          <ThemedText type="small" style={{ color: C.textSecondary, marginBottom: 6, marginLeft: 2 }}>
            {type === 'direct' ? 'Avec qui ?' : 'Participants'}
          </ThemedText>
          <ParticipantPicker
            selected={type === 'direct' ? participants.slice(0, 1) : participants}
            onChange={(users) => setParticipants(type === 'direct' ? users.slice(-1) : users)}
          />
        </View>

        <AuthButton title="Créer" onPress={handleCreate} loading={create.isPending} />
      </ScrollView>
    </SafeAreaView>
  );
}
