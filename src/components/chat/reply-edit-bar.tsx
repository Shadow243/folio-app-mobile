import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { buildReplyPreviewText } from '@/hooks/use-messages';
import { ChatMessage } from '@/lib/types';

interface ReplyEditBarProps {
  mode: 'reply' | 'edit';
  message: ChatMessage;
  onCancel: () => void;
}

/** Bandeau au-dessus de la barre de saisie, façon WhatsApp/Telegram : aperçu du message
    cité en mode réponse, ou du message original en mode édition. */
export function ReplyEditBar({ mode, message, onCancel }: ReplyEditBarProps) {
  const C = useColors();
  const previewText = mode === 'edit' ? (message.body ?? '') : buildReplyPreviewText(message);
  const label = mode === 'edit' ? 'Modifier le message' : (message.sender?.full_name ?? 'Message');

  return (
    <View style={[s.row, { backgroundColor: C.surface, borderTopColor: C.border }]}>
      <View style={[s.accentBar, { backgroundColor: C.accent }]} />
      <Ionicons name={mode === 'edit' ? 'pencil' : 'arrow-undo'} size={16} color={C.accent} />
      <View style={{ flex: 1 }}>
        <ThemedText style={{ fontWeight: '600', fontSize: 13, color: C.accent }} numberOfLines={1}>
          {label}
        </ThemedText>
        <ThemedText numberOfLines={1} style={{ fontSize: 13, color: C.textSecondary }}>
          {previewText}
        </ThemedText>
      </View>
      <TouchableOpacity onPress={onCancel} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Ionicons name="close" size={20} color={C.textSecondary} />
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.three,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  accentBar: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
});
