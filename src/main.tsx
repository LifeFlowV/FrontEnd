import './utils/zodSetup';
import '@fontsource-variable/instrument-sans';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { ThemeSync } from './components/ThemeSync';
import { setupNativeApp } from './mobile/native';
import { registerServiceWorker } from './pwa';
import { AuthProvider } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { shouldRetryTransientApiError, transientApiRetryDelay } from './services/api';
import './styles/global.css';
import './styles/modules.css';

// Depois de uma publicação nova, a aba aberta pode pedir um pedaço que não existe mais: recarregar resolve.
// Se acabou de recarregar, deixa o erro aparecer para não ficar em círculo.
window.addEventListener('vite:preloadError', (event) => {
  if (Date.now() - Number(sessionStorage.getItem('lifeflow:reload') ?? 0) < 60_000) return;
  sessionStorage.setItem('lifeflow:reload', String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

registerServiceWorker();
setupNativeApp();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: shouldRetryTransientApiError,
      retryDelay: transientApiRetryDelay,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <ToastProvider>
            <ThemeSync />
            <App />
          </ToastProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
