import * as Notifications from 'expo-notifications';
import { useIncomingShare } from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';
import { AppState, Linking } from 'react-native';
import { SERVER_URL } from '../../../mobile/src/core/env';
import { count, failed, watchHealth } from '../alerts/health';
import { startAlerts } from '../alerts/local';
import { bringFilms } from '../films/library';
import { lighten } from '../hub/photos';
import { driver } from '../roxi/driver';
import { MAX_SHOWN, rememberPhoto } from '../roxi/photos';
import { readPasted } from '../shop/paste';
import { pathOf } from './links';

/**
 * Every way somebody comes in from outside: an alert that was touched, a yavaya.lat link, a photo or
 * a message shared from WhatsApp. It draws nothing; it opens the screen that was asked for.
 */
const open = (path: string): void => { if (!driver.go(path)) void WebBrowser.openBrowserAsync(`${SERVER_URL}${path}`); };

export function Arrivals() {
  useEffect(() => { startAlerts(); return watchHealth(); }, []);
  useLinks();
  useAlertTaps();
  useShared();
  useFilms();
  return null;
}

/** Once the app has settled, and again whenever it comes back to the front. */
const SETTLED_MS = 20_000;
function useFilms(): void {
  useEffect(() => {
    let timer = setTimeout(() => void bringFilms(), SETTLED_MS);
    const watch = AppState.addEventListener('change', (state) => { clearTimeout(timer); if (state === 'active') timer = setTimeout(() => void bringFilms(), SETTLED_MS); });
    return () => { clearTimeout(timer); watch.remove(); };
  }, []);
}

function useLinks(): void {
  useEffect(() => {
    const arrive = (link: string | null | undefined) => { const path = link ? pathOf(link) : null; if (path) open(path); };
    const first = async () => { try { arrive(await Linking.getInitialURL()); } catch (error) { failed(error, 'link'); } };
    void first();
    const watch = Linking.addEventListener('url', ({ url }) => arrive(url));
    return () => watch.remove();
  }, []);
}

function useAlertTaps(): void {
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!last) return;
    const path = last.notification.request.content.data?.path;
    // Taken once: the phone remembers the last touch, and would open the same screen on the next start.
    Notifications.clearLastNotificationResponse();
    if (typeof path === 'string' && path.startsWith('/')) open(path);
  }, [last]);
}

/** "Compartir" from WhatsApp or the gallery: straight to the sell form, with the photos in it and the message read into its fields. */
function useShared(): void {
  const { resolvedSharedPayloads: arrived, isResolving, clearSharedPayloads } = useIncomingShare();
  useEffect(() => {
    if (isResolving || arrived.length === 0) return;
    const receive = async () => {
      const pictures = arrived.flatMap((item) => (item.contentType === 'image' && item.contentUri ? [item.contentUri] : [])).slice(0, MAX_SHOWN);
      const message = arrived.find((item) => item.shareType === 'text')?.value ?? '';
      const photos = await Promise.all(pictures.map((uri) => lighten(uri)));
      clearSharedPayloads();
      photos.forEach((photo) => { if (photo) rememberPhoto(photo); });
      if (!message.trim() && !photos.some(Boolean)) return;
      count('share.in');
      driver.show({ kind: 'sell', fields: { ...(readPasted(message) as Record<string, string>), from: 'share' } });
    };
    void receive();
  }, [arrived, clearSharedPayloads, isResolving]);
}
