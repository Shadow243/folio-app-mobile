import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { useColors } from '@/hooks/use-colors';

interface MessageActionsProps {
  onReply: () => void;
  onEdit?: () => void;
  onDelete: () => void;
}

/** Petite barre d'actions affichée à côté de la barre de réactions lors d'un appui long,
    façon menu contextuel WhatsApp (répondre / modifier / supprimer). */
export function MessageActions({ onReply, onEdit, onDelete }: MessageActionsProps) {
  const C = useColors();

  return (
    <View style={[s.row, { backgroundColor: C.surface, borderColor: C.border }]}>
      <TouchableOpacity onPress={onReply} style={s.item} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
        <Ionicons name="arrow-undo-outline" size={18} color={C.text} />
      </TouchableOpacity>
      {onEdit && (
        <TouchableOpacity onPress={onEdit} style={s.item} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
          <Ionicons name="pencil-outline" size={18} color={C.text} />
        </TouchableOpacity>
      )}
      <TouchableOpacity onPress={onDelete} style={s.item} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
        <Ionicons name="trash-outline" size={18} color="#d33" />
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 6,
    gap: 4,
    alignSelf: 'flex-start',
  },
  item: { padding: 4 },
});
