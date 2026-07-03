import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { Avatar } from '@/components/avatar';
import { ThemedText } from '@/components/themed-text';
import { UserSearchInput } from '@/components/user-search-input';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { UserSearchResult } from '@/hooks/use-user-search';

interface ParticipantPickerProps {
  selected: UserSearchResult[];
  onChange: (users: UserSearchResult[]) => void;
}

export function ParticipantPicker({ selected, onChange }: ParticipantPickerProps) {
  const C = useColors();

  function handleAdd(user: UserSearchResult | null) {
    if (!user || selected.some((u) => u.id === user.id)) return;
    onChange([...selected, user]);
  }

  function handleRemove(userId: string) {
    onChange(selected.filter((u) => u.id !== userId));
  }

  return (
    <View style={{ gap: Spacing.two }}>
      <UserSearchInput selected={null} onSelect={handleAdd} />

      {selected.length > 0 && (
        <View style={s.chipsRow}>
          {selected.map((user) => (
            <View key={user.id} style={[s.chip, { backgroundColor: C.surface, borderColor: C.border }]}>
              <Avatar name={user.full_name} avatar={user.avatar} size={24} />
              <ThemedText style={{ fontSize: 13, color: C.text }}>{user.full_name}</ThemedText>
              <TouchableOpacity onPress={() => handleRemove(user.id)} hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}>
                <Ionicons name="close" size={14} color={C.textSecondary} />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
});
