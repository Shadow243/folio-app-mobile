import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, TouchableOpacity, View } from 'react-native';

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

export function AttachmentMenu({ visible, onClose, onPickImage, onPickDocument, onCreatePoll, onShare }: AttachmentMenuProps) {
  const C = useColors();

  const options: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }[] = [
    { icon: 'image-outline', label: 'Photo', onPress: onPickImage },
    { icon: 'document-attach-outline', label: 'Document', onPress: onPickDocument },
    { icon: 'bar-chart-outline', label: 'Sondage', onPress: onCreatePoll },
    { icon: 'share-social-outline', label: 'Partager une cotisation / un projet', onPress: onShare },
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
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
                // Laisser l'animation de fermeture du Modal se terminer avant de présenter un
                // second Modal natif (image/document picker) : les présenter en même temps
                // fait planter le picker natif sur certaines plateformes.
                setTimeout(opt.onPress, 300);
              }}>
              <View style={[s.iconWrap, { backgroundColor: C.accent + '15' }]}>
                <Ionicons name={opt.icon} size={20} color={C.accent} />
              </View>
              <ThemedText style={{ color: C.text, fontSize: 15, fontWeight: '600' }}>{opt.label}</ThemedText>
            </TouchableOpacity>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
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
