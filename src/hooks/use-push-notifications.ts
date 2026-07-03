import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { api } from '@/lib/api';

// Configuration du comportement des notifications (badge, son, alerte)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge:  true,
  }),
});

async function registerForPushNotifications(): Promise<string | null> {
  if (!Device.isDevice) {
    // En simulateur : pas de push, mais on continue sans erreur
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'FolioApp',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#B5F23D',
    });
  }

  try {
    // projectId requis pour Expo Go et development builds
    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId;

    const tokenData = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined
    );
    return tokenData.data;
  } catch {
    // Sur Expo Go sans projectId configuré, les push ne fonctionnent pas
    // mais l'app continue de marcher normalement
    return null;
  }
}

export function usePushNotifications() {
  const notificationListener  = useRef<Notifications.EventSubscription>();
  const responseListener       = useRef<Notifications.EventSubscription>();

  useEffect(() => {
    // Enregistrer l'appareil et envoyer le token au backend
    registerForPushNotifications().then(async (token) => {
      if (token) {
        try {
          await api.post('/v1/push-token', { token });
        } catch {
          // Silencieux si échec
        }
      }
    });

    // Écouter les notifications reçues (app ouverte)
    notificationListener.current = Notifications.addNotificationReceivedListener(
      (notification) => {
        console.log('Notification reçue:', notification);
      }
    );

    // Écouter les taps sur les notifications (app fermée/background)
    responseListener.current = Notifications.addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as
          | { type?: string; conversation_id?: string }
          | undefined;

        if ((data?.type === 'chat_message' || data?.type === 'conversation_invited') && data.conversation_id) {
          router.push(`/(app)/conversation/${data.conversation_id}`);
        }
      }
    );

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);
}
