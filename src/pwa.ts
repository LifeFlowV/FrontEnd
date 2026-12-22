/** Registra o service worker só no site publicado (no desenvolvimento e no APK ele não é usado). */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || import.meta.env.VITE_DEMO === 'true' || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* sem instalação, o app segue funcionando */ });
  });
}
