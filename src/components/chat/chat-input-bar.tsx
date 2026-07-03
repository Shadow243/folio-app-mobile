import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';

interface ChatInputBarProps {
  onSend: (body: string) => void;
  onCreatePoll: () => void;
  sending?: boolean;
}

export function ChatInputBar({ onSend, onCreatePoll, sending }: ChatInputBarProps) {
  const C = useColors();
  const [text, setText] = useState('');

  function handleSend() {
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
  }

  return (
    <View style={[s.row, { backgroundColor: C.surface, borderTopColor: C.border }]}>
      <TouchableOpacity onPress={onCreatePoll} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Ionicons name="bar-chart-outline" size={24} color={C.textSecondary} />
      </TouchableOpacity>

      <TextInput
        style={[s.input, { color: C.text, backgroundColor: C.background }]}
        placeholder="Message..."
        placeholderTextColor={C.textTertiary}
        value={text}
        onChangeText={setText}
        multiline
        selectionColor={C.accent}
      />

      <TouchableOpacity
        onPress={handleSend}
        disabled={!text.trim() || sending}
        style={[s.sendButton, { backgroundColor: text.trim() ? C.accent : C.border }]}>
        <Ionicons name="arrow-up" size={20} color={text.trim() ? C.accentFg : C.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    borderRadius: 20,
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    maxHeight: 120,
    fontSize: 15,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
