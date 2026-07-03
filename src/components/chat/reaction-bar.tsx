import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useColors } from '@/hooks/use-colors';

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

interface ReactionBarProps {
  onSelect: (emoji: string) => void;
}

export function ReactionBar({ onSelect }: ReactionBarProps) {
  const C = useColors();

  return (
    <View style={[s.row, { backgroundColor: C.surface, borderColor: C.border }]}>
      {QUICK_REACTIONS.map((emoji) => (
        <TouchableOpacity
          key={emoji}
          onPress={() => onSelect(emoji)}
          style={s.item}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
          <ThemedText style={s.emoji}>{emoji}</ThemedText>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: {
    flexDirection: 'row',
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 4,
    alignSelf: 'flex-start',
  },
  item: { padding: 4 },
  emoji: { fontSize: 22 },
});
