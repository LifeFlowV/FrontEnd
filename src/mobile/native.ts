/**
 * Ponte com o app Android (mobile/android). Só faz algo dentro do APK, onde existe `window.LifeFlowNative`:
 * no navegador nada muda.
 */
import { ApiError, api } from '../services/api';

interface NativeBridge {
  scheduleReminders(json: string): void;
  clearReminders(): void;
  testNotification(): boolean;
  shareText(fileName: string, text: string): void;
}

interface PendingReminder { key: string; title: string; date: string; startTime: string | null; remindOn: string }

export const isNativeApp = () => 'LifeFlowNative' in window;
const bridge = () => (window as unknown as { LifeFlowNative?: NativeBridge }).LifeFlowNative;

/** Pede um aviso de teste para daqui a um minuto. `false` quando falta permitir as notificações. */
export const testNativeNotification = () => bridge()?.testNotification() ?? false;

export function setupNativeApp(): void {
  const native = bridge();
  if (!native) return;

  // O WebView não baixa arquivos "blob:"; a exportação em CSV vai para o compartilhamento do Android.
  document.addEventListener('click', (event) => {
    const link = (event.target as Element | null)?.closest?.('a[download]') as HTMLAnchorElement | null;
    if (!link || !link.href.startsWith('blob:')) return;
    event.preventDefault();
    const name = link.download;
    void fetch(link.href).then((r) => r.text()).then((text) => native.shareText(name, text));
  }, true);

  // Agenda os avisos dos próximos 30 dias, para chegarem mesmo com o app fechado.
  const sync = () => {
    api<{ items: PendingReminder[] }>('/reminders?ahead=30')
      .then(({ items }) => native.scheduleReminders(JSON.stringify(items.map(({ key, title, date, startTime, remindOn }) => ({ key, title, date, startTime, remindOn })))))
      .catch((error: unknown) => {
        // saiu da conta (ou a sessão caiu): os avisos dela não podem continuar tocando
        if (error instanceof ApiError && error.status === 401) native.clearReminders();
        // sem rede ou versão sem lembretes: mantém o que já estava agendado e tenta depois
      });
  };
  window.setTimeout(sync, 5000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sync(); });
  window.addEventListener('lifeflow:sync', sync);
}
