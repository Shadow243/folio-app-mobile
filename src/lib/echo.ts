import Echo from 'laravel-echo';
// Sous-chemin dédié React Native : l'import par défaut 'pusher-js' résout vers le build
// navigateur et casse l'instanciation sous Hermes ("constructor is not callable").
// Le bundle CJS de ce sous-chemin exporte la classe sur la propriété nommée `.Pusher`
// (pas en export par défaut, malgré ce que suggèrent les types) : on la récupère
// explicitement pour ne jamais se retrouver avec l'objet module entier à la place de la classe.
import * as PusherModule from 'pusher-js/react-native';
import { AppState } from 'react-native';

import { API_URL, getApiToken } from '@/lib/api';

const Pusher = (PusherModule as unknown as { Pusher?: unknown; default?: unknown }).Pusher
  ?? (PusherModule as unknown as { default?: unknown }).default
  ?? PusherModule;

// @ts-expect-error - laravel-echo attend Pusher sur l'objet global en dernier recours
global.Pusher = Pusher;

/**
 * Hôte/port du serveur Reverb. En dev, Reverb tourne sur localhost:8080 (voir .env
 * REVERB_HOST/REVERB_PORT côté API) : un device/simulateur physique ne peut pas
 * atteindre "localhost" de la machine de dev, il faut soit un second tunnel ngrok
 * pointant sur le port 8080, soit exposer Reverb derrière le même domaine ngrok
 * que l'API. Ajuster ces constantes selon l'environnement.
 */
const REVERB_HOST = 'landfall-defense-margarita.ngrok-free.dev';
const REVERB_PORT = 443;
const REVERB_SCHEME: 'http' | 'https' = 'https';

let echoInstance: Echo<'reverb'> | null = null;

/**
 * Le temps réel est une fonctionnalité secondaire : une erreur d'instanciation (réseau,
 * lib native manquante, etc.) ne doit jamais faire échouer le login/logout qui déclenchent
 * cette fonction. Toute erreur est donc avalée silencieusement ici.
 */
export function initEcho(): Echo<'reverb'> | null {
  if (echoInstance) {
    return echoInstance;
  }

  try {
    echoInstance = new Echo({
      broadcaster: 'reverb',
      key: 'xyccdfm0bposdfihbel3',
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Pusher: Pusher as any,
      wsHost: REVERB_HOST,
      wsPort: REVERB_PORT,
      wssPort: REVERB_PORT,
      forceTLS: REVERB_SCHEME === 'https',
      enabledTransports: ['ws', 'wss'],
      authEndpoint: `${API_URL}/broadcasting/auth`,
      auth: {
        headers: {
          Authorization: `Bearer ${getApiToken() ?? ''}`,
          Accept: 'application/json',
        },
      },
    });
  } catch (error) {
    console.warn('Echo: échec de connexion temps réel (non bloquant)', error);
    echoInstance = null;
  }

  return echoInstance;
}

export function getEcho(): Echo<'reverb'> | null {
  return echoInstance;
}

export function disconnectEcho(): void {
  try {
    echoInstance?.disconnect();
  } catch (error) {
    console.warn('Echo: échec de déconnexion (non bloquant)', error);
  }
  echoInstance = null;
}

/** À appeler après login/logout : le token a changé, il faut reconstruire la connexion. */
export function reconnectEcho(): void {
  disconnectEcho();
  if (getApiToken()) {
    initEcho();
  }
}

AppState.addEventListener('change', (state) => {
  if (state === 'active' && getApiToken() && !echoInstance) {
    initEcho();
  }
});
