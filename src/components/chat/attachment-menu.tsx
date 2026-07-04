import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-colors';

interface AttachmentMenuProps {
  visible: boolean;
  onClose: () => void;
  onPickImage: () => void;
  onPickDocument: () => void;
  onCreatePoll: () => void;
  onShare: () => void;
}

/**
 * Superposition simple (pas un <Modal> natif) : un vrai Modal présenterait une fenêtre
 * native distincte, ce qui entre en conflit avec la présentation du picker photo/document
 * (lui-même un Modal natif) déclenchée juste après — la seconde présentation échoue alors
 * silencieusement (aucune erreur JS, car bloqué côté natif). Une simple vue superposée
 * n'a pas ce problème : elle se ferme immédiatement, sans rien "présenter" nativement.
 */
export function AttachmentMenu({ visible, onClose, onPickImage, onPickDocument, onCreatePoll, onShare }: AttachmentMenuProps) {
  const C = useColors();

  if (!visible) {
    return null;
  }

  const options: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }[] = [
    { icon: 'image-outline', label: 'Photo', onPress: onPickImage },
    { icon: 'document-attach-outline', label: 'Document', onPress: onPickDocument },
    { icon: 'bar-chart-outline', label: 'Sondage', onPress: onCreatePoll },
    { icon: 'share-social-outline', label: 'Partager une cotisation / un projet', onPress: onShare },
  ];

  return (
    <Pressable style={s.backdrop} onPress={onClose}>
      <Pressable style={[s.sheet, { backgroundColor: C.surface }]} onPress={(e) => e.stopPropagation()}>
        <View style={[s.handle, { backgroundColor: C.border }]} />

        {options.map((opt) => (
          <TouchableOpacity
            key={opt.label}
            style={s.item}
            activeOpacity={0.7}
            onPress={() => {
              onClose();
              opt.onPress();
            }}>
            <View style={[s.iconWrap, { backgroundColor: C.accent + '15' }]}>
              <Ionicons name={opt.icon} size={20} color={C.accent} />
            </View>
            <ThemedText style={{ color: C.text, fontSize: 15, fontWeight: '600' }}>{opt.label}</ThemedText>
          </TouchableOpacity>
        ))}
      </Pressable>
    </Pressable>
  );
}

const s = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
    zIndex: 1000,
    elevation: 20,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 10,
    paddingBottom: Spacing.five,
    paddingHorizontal: Spacing.four,
    gap: 4,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: Spacing.three,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 12,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
