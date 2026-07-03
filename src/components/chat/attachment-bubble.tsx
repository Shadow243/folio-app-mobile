import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useColors } from '@/hooks/use-colors';
import { MessageAttachment } from '@/lib/types';

function formatSize(bytes: number | null): string {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function AttachmentBubble({ attachment }: { attachment: MessageAttachment }) {
  const C = useColors();

  if (attachment.kind === 'image') {
    return (
      <TouchableOpacity onPress={() => WebBrowser.openBrowserAsync(attachment.url)} activeOpacity={0.85}>
        <Image source={{ uri: attachment.url }} style={s.image} contentFit="cover" />
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      onPress={() => WebBrowser.openBrowserAsync(attachment.url)}
      activeOpacity={0.75}
      style={[s.fileRow, { backgroundColor: C.background, borderColor: C.border }]}>
      <View style={[s.fileIcon, { backgroundColor: C.accent + '15' }]}>
        <Ionicons name="document-text-outline" size={20} color={C.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <ThemedText style={{ fontWeight: '600', color: C.text }} numberOfLines={1}>
          {attachment.filename ?? 'Document'}
        </ThemedText>
        {!!attachment.size && (
          <ThemedText style={{ fontSize: 11, color: C.textSecondary }}>{formatSize(attachment.size)}</ThemedText>
        )}
      </View>
      <Ionicons name="download-outline" size={18} color={C.textSecondary} />
    </TouchableOpacity>
  );
}

const s = StyleSheet.create({
  image: { width: 220, height: 220, borderRadius: 14 },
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
