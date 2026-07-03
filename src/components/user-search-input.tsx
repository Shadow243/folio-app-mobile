import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import {
  ActivityIndicator, StyleSheet, TextInput,
  TouchableOpacity, View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';
import { getStorageUrl } from '@/lib/api';
import { UserSearchResult, useUserSearch } from '@/hooks/use-user-search';

interface Props {
  onSelect: (user: UserSearchResult | null) => void;
  selected: UserSearchResult | null;
  placeholder?: string;
}

export function UserSearchInput({ onSelect, selected, placeholder = 'Rechercher par nom, email ou téléphone...' }: Props) {
  const C = useColors();
  const [query, setQuery] = useState('');
  const [showResults, setShowResults] = useState(false);

  const { data: results = [], isLoading } = useUserSearch(query);

  function handleSelect(user: UserSearchResult) {
    onSelect(user);
    setQuery('');
    setShowResults(false);
  }

  function handleClear() {
    onSelect(null);
    setQuery('');
    setShowResults(false);
  }

  // Utilisateur sélectionné
  if (selected) {
    return (
      <View style={[s.selectedCard, { backgroundColor: C.accent + '12', borderColor: C.accent + '40' }]}>
        <View style={[s.avatar, { backgroundColor: C.accent }]}>
          {selected.avatar ? (
            <Image
              source={{ uri: getStorageUrl(selected.avatar) ?? '' }}
              style={{ width: 36, height: 36, borderRadius: 18 }}
              contentFit="cover"
            />
          ) : (
            <ThemedText style={{ color: C.accentFg, fontWeight: '700', fontSize: 15 }}>
              {selected.full_name[0].toUpperCase()}
            </ThemedText>
          )}
        </View>
        <View style={{ flex: 1 }}>
          <ThemedText style={{ fontWeight: '700', color: C.accent }}>{selected.full_name}</ThemedText>
          <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>{selected.email}</ThemedText>
        </View>
        <TouchableOpacity onPress={handleClear} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
          <Ionicons name="close-circle" size={20} color={C.accent} />
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View>
      {/* Search input */}
      <View style={[s.inputRow, { backgroundColor: C.surface, borderColor: showResults && results.length > 0 ? C.accent : C.border }]}>
        <Ionicons name="search-outline" size={18} color={C.textSecondary} />
        <TextInput
          style={[s.input, { color: C.text }]}
          placeholder={placeholder}
          placeholderTextColor={C.textTertiary}
          value={query}
          onChangeText={(v) => { setQuery(v); setShowResults(true); }}
          onFocus={() => setShowResults(true)}
          autoCapitalize="none"
          selectionColor={C.accent}
        />
        {isLoading && <ActivityIndicator size="small" color={C.accent} />}
        {query.length > 0 && !isLoading && (
          <TouchableOpacity onPress={() => { setQuery(''); setShowResults(false); }}>
            <Ionicons name="close-circle-outline" size={18} color={C.textSecondary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Results dropdown */}
      {showResults && query.trim().length >= 2 && (
        <View style={[s.dropdown, { backgroundColor: C.surface, borderColor: C.border }]}>
          {results.length === 0 && !isLoading && (
            <View style={s.noResult}>
              <Ionicons name="person-outline" size={20} color={C.textSecondary} />
              <ThemedText style={{ fontSize: 13, color: C.textSecondary }}>
                Aucun utilisateur trouvé pour "{query}"
              </ThemedText>
              <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>
                Vous pourrez ajouter un membre externe avec son nom et téléphone.
              </ThemedText>
            </View>
          )}
          {results.map((user, i) => (
            <TouchableOpacity
              key={user.id}
              style={[s.resultItem, i < results.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border }]}
              onPress={() => handleSelect(user)}
              activeOpacity={0.7}>
              <View style={[s.avatar, { backgroundColor: C.accent + '20' }]}>
                {user.avatar ? (
                  <Image source={{ uri: getStorageUrl(user.avatar) ?? '' }} style={{ width: 36, height: 36, borderRadius: 18 }} contentFit="cover" />
                ) : (
                  <ThemedText style={{ color: C.accent, fontWeight: '700', fontSize: 14 }}>
                    {user.full_name[0].toUpperCase()}
                  </ThemedText>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText style={{ fontWeight: '600', color: C.text, fontSize: 14 }}>{user.full_name}</ThemedText>
                <ThemedText style={{ fontSize: 12, color: C.textSecondary }}>{user.email}</ThemedText>
                {user.phone && <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>{user.phone}</ThemedText>}
              </View>
              <Ionicons name="add-circle-outline" size={20} color={C.accent} />
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  inputRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderRadius: 14, borderWidth: 1,
    paddingHorizontal: Spacing.three, paddingVertical: Spacing.two,
  },
  input: { flex: 1, fontSize: 15 },
  dropdown: {
    marginTop: 4, borderRadius: 14, borderWidth: 1,
    overflow: 'hidden', maxHeight: 260,
  },
  noResult: {
    alignItems: 'center', gap: 6, padding: Spacing.three,
  },
  resultItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: Spacing.three, paddingVertical: 12,
  },
  selectedCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    borderRadius: 14, borderWidth: 1, padding: 10,
  },
  avatar: {
    width: 36, height: 36, borderRadius: 18,
    alignItems: 'center', justifyContent: 'center',
  },
});
