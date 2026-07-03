import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, ScrollView, Switch, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthButton, AuthInput } from '@/components/auth/auth-input';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { useSendMessage } from '@/hooks/use-messages';
import { getErrorMessage } from '@/lib/api';

export default function CreatePollScreen() {
  const C = useColors();
  const { conversationId } = useLocalSearchParams<{ conversationId: string }>();
  const send = useSendMessage(conversationId);

  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);

  function updateOption(index: number, value: string) {
    setOptions((prev) => prev.map((o, i) => (i === index ? value : o)));
  }

  function addOption() {
    setOptions((prev) => [...prev, '']);
  }

  function removeOption(index: number) {
    setOptions((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleCreate() {
    const cleanOptions = options.map((o) => o.trim()).filter(Boolean);

    if (!question.trim()) {
      Alert.alert('Question requise', 'Écrivez la question du sondage.');
      return;
    }
    if (cleanOptions.length < 2) {
      Alert.alert('Options insuffisantes', 'Ajoutez au moins deux options.');
      return;
    }

    try {
      await send.mutateAsync({
        type: 'poll',
        poll: { question: question.trim(), options: cleanOptions, allow_multiple: allowMultiple },
      });
      router.back();
    } catch (e) {
      Alert.alert('Erreur', getErrorMessage(e));
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.background }} edges={['left', 'right', 'bottom']}>
      <Stack.Screen options={{ title: 'Nouveau sondage' }} />

      <ScrollView contentContainerStyle={{ padding: Spacing.four, gap: Spacing.three }} keyboardShouldPersistTaps="handled">
        <AuthInput label="Question" value={question} onChangeText={setQuestion} placeholder="Ex : On mange où ce soir ?" />

        <View style={{ gap: Spacing.two }}>
          <ThemedText type="small" style={{ color: C.textSecondary, marginLeft: 2 }}>Options</ThemedText>
          {options.map((option, index) => (
            <View key={index} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <AuthInput
                  value={option}
                  onChangeText={(v) => updateOption(index, v)}
                  placeholder={`Option ${index + 1}`}
                />
              </View>
              {options.length > 2 && (
                <TouchableOpacity onPress={() => removeOption(index)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close-circle-outline" size={22} color={C.textSecondary} />
                </TouchableOpacity>
              )}
            </View>
          ))}

          <TouchableOpacity onPress={addOption} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 }}>
            <Ionicons name="add-circle-outline" size={20} color={C.accent} />
            <ThemedText style={{ color: C.accent, fontWeight: '600' }}>Ajouter une option</ThemedText>
          </TouchableOpacity>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
          <ThemedText style={{ color: C.text }}>Autoriser plusieurs choix</ThemedText>
          <Switch value={allowMultiple} onValueChange={setAllowMultiple} trackColor={{ true: C.accent }} />
        </View>

        <AuthButton title="Créer le sondage" onPress={handleCreate} loading={send.isPending} />
      </ScrollView>
    </SafeAreaView>
  );
}
