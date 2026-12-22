import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import type { Reminder } from '../types/reminder';
import { pendingNotifications } from '../utils/reminder';

const CHANGED = 'lifeflow:notify-changed';
const enabledKey = (userId: string) => `lifeflow:notify:${userId}`;
const sentKey = (userId: string) => `lifeflow:notified:${userId}`;

const supported = () => typeof window !== 'undefined' && 'Notification' in window;

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** Escolha do usuário, guardada neste navegador (a permissão também é por navegador). */
export function useNotificationPreference(userId: string | undefined) {
  const enabled = useSyncExternalStore(subscribe, () =>
    !!userId && supported() && Notification.permission === 'granted' && localStorage.getItem(enabledKey(userId)) === '1');
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() => (supported() ? Notification.permission : 'unsupported'));

  const setEnabled = useCallback(async (on: boolean) => {
    if (!userId || !supported()) return;
    if (on) {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== 'granted') return;
      localStorage.setItem(enabledKey(userId), '1');
    } else {
      localStorage.removeItem(enabledKey(userId));
    }
    window.dispatchEvent(new Event(CHANGED));
  }, [userId]);

  return { enabled, permission, setEnabled };
}

/** Dispara os avisos enquanto o Tempo e Troco está aberto. */
export function useBrowserNotifications(userId: string | undefined, enabled: boolean, items: Reminder[] | undefined) {
  useEffect(() => {
    if (!userId || !enabled || !items) return;
    const run = () => {
      let sent: string[] = [];
      try { sent = JSON.parse(localStorage.getItem(sentKey(userId)) ?? '[]') as string[]; } catch { /* recomeça do zero */ }
      const pending = pendingNotifications(items, new Date(), new Set(sent));
      if (pending.length === 0) return;
      const delivered: string[] = [];
      for (const n of pending) {
        try {
          const notification = new Notification(n.title, { body: n.body, tag: n.ids[n.ids.length - 1], icon: '/favicon.svg' });
          notification.onclick = () => { window.focus(); window.location.assign('/lembretes'); };
          delivered.push(...n.ids);
        } catch {
          return; // alguns navegadores de celular só permitem avisos pelo app instalado
        }
      }
      localStorage.setItem(sentKey(userId), JSON.stringify([...sent, ...delivered].slice(-500)));
    };
    run();
    const timer = window.setInterval(run, 60_000);
    return () => window.clearInterval(timer);
  }, [userId, enabled, items]);
}
