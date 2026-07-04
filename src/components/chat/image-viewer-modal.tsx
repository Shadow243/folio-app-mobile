import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
// API historique : cohérent avec le reste du chat (voir conversation/[id].tsx) et suffisant
// pour un simple téléchargement vers le cache local avant partage/enregistrement.
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { ActivityIndicator, Alert, Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface ImageViewerModalProps {
  visible: boolean;
  uri: string | null;
  onClose: () => void;
}

export function ImageViewerModal({ visible, uri, onClose }: ImageViewerModalProps) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  async function downloadToCache(): Promise<string | null> {
    if (!uri) return null;
    try {
      const filename = uri.split('/').pop()?.split('?')[0] || `photo-${Date.now()}.jpg`;
      const dest = `${FileSystem.cacheDirectory}${filename}`;
      const { uri: localUri } = await FileSystem.downloadAsync(uri, dest);
      return localUri;
    } catch {
      Alert.alert('Erreur', "Impossible de télécharger l'image.");
      return null;
    }
  }

  async function handleSave() {
    setBusy(true);
    try {
      const perm = await MediaLibrary.requestPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission requise', "Autorisez l'accès aux photos pour enregistrer l'image.");
        return;
      }
      const localUri = await downloadToCache();
      if (!localUri) return;
      await MediaLibrary.saveToLibraryAsync(localUri);
      Alert.alert('Enregistré', 'Image enregistrée dans la galerie.');
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    setBusy(true);
    try {
      const localUri = await downloadToCache();
      if (!localUri) return;
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(localUri);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible && !!uri} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={[s.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          <View style={s.headerActions}>
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <TouchableOpacity onPress={handleSave} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <Ionicons name="download-outline" size={24} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity onPress={handleShare} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                  <Ionicons name="share-outline" size={24} color="#fff" />
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        {uri && <Image source={{ uri }} style={s.image} contentFit="contain" />}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  headerActions: { flexDirection: 'row', gap: 20 },
  image: { flex: 1, width: '100%' },
});
