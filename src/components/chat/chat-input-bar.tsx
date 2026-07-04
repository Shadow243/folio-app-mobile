import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';

interface ChatInputBarProps {
  onSend: (body: string) => void;
  onOpenAttachmentMenu: () => void;
  sending?: boolean;
  /** Modifie un message existant plutôt que d'en envoyer un nouveau. */
  editingMessageId?: string;
  editingInitialBody?: string;
  onSubmitEdit?: (body: string) => void;
}

export function ChatInputBar({
  onSend,
  onOpenAttachmentMenu,
  sending,
  editingMessageId,
  editingInitialBody,
  onSubmitEdit,
}: ChatInputBarProps) {
  const C = useColors();
  const [text, setText] = useState('');

  // Préremplir avec le texte original à chaque nouvelle entrée en mode édition (et à la
  // sortie, vider le brouillon) — WhatsApp fait de même plutôt que de fusionner les deux.
  useEffect(() => {
    setText(editingMessageId ? (editingInitialBody ?? '') : '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingMessageId]);

  function handleSend() {
    const trimmed = text.trim();
    if (!trimmed) return;
    if (editingMessageId) {
      onSubmitEdit?.(trimmed);
    } else {
      onSend(trimmed);
    }
    setText('');
  }

  return (
    <View style={[s.row, { backgroundColor: C.surface, borderTopColor: C.border }]}>
      {!editingMessageId && (
        <TouchableOpacity onPress={onOpenAttachmentMenu} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="add-circle-outline" size={28} color={C.accent} />
        </TouchableOpacity>
      )}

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
        <Ionicons
          name={editingMessageId ? 'checkmark' : 'arrow-up'}
          size={20}
          color={text.trim() ? C.accentFg : C.textSecondary}
        />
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
