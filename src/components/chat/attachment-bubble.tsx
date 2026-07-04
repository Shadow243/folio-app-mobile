import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';

import { ImageViewerModal } from '@/components/chat/image-viewer-modal';
import { ThemedText } from '@/components/themed-text';
import { useColors } from '@/hooks/use-colors';
import { getStorageUrl } from '@/lib/api';
import { MessageAttachment } from '@/lib/types';
import { useSettingsStore } from '@/store/settings.store';

function formatSize(bytes: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

interface AttachmentBubbleProps {
  attachment: MessageAttachment;
  /** Le message est de moi : mes propres photos ne sont jamais masquées par l'économiseur de données. */
  isMine?: boolean;
  /** Envoi optimiste en cours vers le serveur (pas un téléchargement de réception). */
  pending?: boolean;
  failed?: boolean;
  onRetry?: () => void;
  /** Transmis par MessageBubble : l'appui long doit ouvrir la barre de réactions même
      au-dessus de l'image, sinon le TouchableOpacity interne intercepte le geste. */
  onLongPress?: () => void;
}

export function AttachmentBubble({ attachment, isMine, pending, failed, onRetry, onLongPress }: AttachmentBubbleProps) {
  const C = useColors();
  // Un aperçu optimiste utilise une data-URI locale (data:...) : la faire passer par
  // getStorageUrl la traiterait à tort comme un chemin storage relatif du serveur.
  const isLocalUri = attachment.url.startsWith('data:') || attachment.url.startsWith('file:');
  const url = isLocalUri ? attachment.url : (getStorageUrl(attachment.url) ?? attachment.url);
  const [viewerVisible, setViewerVisible] = useState(false);
  const autoDownload = useSettingsStore((st) => st.autoDownloadImages);
  // Économie de données façon WhatsApp : uniquement pour les photos reçues des autres —
  // les miennes sont déjà sur l'appareil, inutile de les cacher derrière un bouton.
  const [revealed, setRevealed] = useState(autoDownload || isMine || isLocalUri);
  const [imageLoaded, setImageLoaded] = useState(false);

  if (attachment.kind === 'image') {
    if (!revealed) {
      return (
        <TouchableOpacity
          onPress={() => setRevealed(true)}
          onLongPress={onLongPress}
          activeOpacity={0.8}
          style={[s.placeholder, { backgroundColor: C.surface, borderColor: C.border }]}>
          <Ionicons name="image-outline" size={32} color={C.textSecondary} />
          <View style={[s.downloadBadge, { backgroundColor: C.accent }]}>
            <Ionicons name="arrow-down" size={14} color={C.accentFg} />
          </View>
        </TouchableOpacity>
      );
    }

    return (
      <>
        <TouchableOpacity
          onPress={() => (failed ? onRetry?.() : imageLoaded && setViewerVisible(true))}
          onLongPress={onLongPress}
          activeOpacity={0.85}
          style={s.imageWrap}>
          <Image source={{ uri: url }} style={s.image} contentFit="cover" onLoadEnd={() => setImageLoaded(true)} />

          {/* Image serveur pas encore chargée en local : un loader plutôt qu'un vide, on
              ne bascule sur la photo qu'une fois réellement prête à s'afficher. */}
          {!imageLoaded && (
            <View style={[s.imageOverlay, { backgroundColor: C.surface }]}>
              <ActivityIndicator color={C.accent} />
            </View>
          )}

          {/* Photo déjà visible localement (aperçu optimiste) mais envoi vers le serveur
              toujours en cours. */}
          {imageLoaded && pending && (
            <View style={[s.imageOverlay, { backgroundColor: '#00000055' }]}>
              <ActivityIndicator color="#fff" />
            </View>
          )}

          {imageLoaded && failed && (
            <View style={[s.imageOverlay, { backgroundColor: '#00000070' }]}>
              <Ionicons name="refresh" size={22} color="#fff" />
              <ThemedText style={{ color: '#fff', fontSize: 11, marginTop: 4, fontWeight: '600' }}>
                Réessayer
              </ThemedText>
            </View>
          )}

          {imageLoaded && !pending && !failed && isMine && (
            <View style={[s.sentBadge, { backgroundColor: '#00000055' }]}>
              <Ionicons name="checkmark" size={12} color="#fff" />
            </View>
          )}
        </TouchableOpacity>
        <ImageViewerModal visible={viewerVisible} uri={url} onClose={() => setViewerVisible(false)} />
      </>
    );
  }

  return (
    <TouchableOpacity
      onPress={() => (failed ? onRetry?.() : WebBrowser.openBrowserAsync(url))}
      onLongPress={onLongPress}
      activeOpacity={0.75}
      style={[s.fileRow, { backgroundColor: C.background, borderColor: C.border }]}>
      <View style={[s.fileIcon, { backgroundColor: C.accent + '15' }]}>
        <Ionicons
          name={failed ? 'alert-circle-outline' : 'document-text-outline'}
          size={20}
          color={failed ? '#d33' : C.accent}
        />
      </View>
      <View style={{ flex: 1 }}>
        <ThemedText style={{ fontWeight: '600', color: C.text }} numberOfLines={1}>
          {attachment.filename ?? 'Document'}
        </ThemedText>
        {failed ? (
          <ThemedText style={{ fontSize: 11, color: '#d33' }}>Échec — appuyer pour réessayer</ThemedText>
        ) : (
          !!attachment.size && (
            <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>{formatSize(attachment.size)}</ThemedText>
          )
        )}
      </View>
      {pending ? (
        <ActivityIndicator size="small" color={C.textSecondary} />
      ) : (
        <Ionicons name="download-outline" size={18} color={C.textSecondary} />
      )}
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  image: { width: 240, height: 240 },
  imageWrap: { width: 240, height: 240, borderRadius: 14, overflow: 'hidden' },
  imageOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  sentBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholder: {
    width: 240,
    height: 180,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  downloadBadge: {
    position: 'absolute',
    bottom: 10,
    right: 10,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    minWidth: 220,
  },
  fileIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
});
