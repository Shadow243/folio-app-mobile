import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useColors } from '@/hooks/use-colors';
import { getStorageUrl } from '@/lib/api';

interface AvatarProps {
  name: string;
  avatar?: string | null;
  size?: number;
}

export function Avatar({ name, avatar, size = 40 }: AvatarProps) {
  const C = useColors();
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  return (
    <View
      style={[
        styles.container,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: C.accent + '20' },
      ]}>
      {avatar ? (
        <Image
          source={{ uri: getStorageUrl(avatar) ?? '' }}
          style={{ width: size, height: size, borderRadius: size / 2 }}
          contentFit="cover"
        />
      ) : (
        <ThemedText style={{ color: C.accent, fontWeight: '700', fontSize: size * 0.4 }}>
          {initial}
        </ThemedText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center' },
});
