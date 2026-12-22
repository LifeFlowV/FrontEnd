import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { googleService, syncAll } from '../services/googleService';
import type { GoogleStatus } from '../types/google';

/** Avisado quando um compromisso muda no app, para levar a mudança ao Google sem esperar. */
export const AGENDA_CHANGED = 'lifeflow:agenda-changed';

const STALE_AFTER = 5 * 60_000;

export const useGoogleStatus = () => useQuery({ queryKey: ['google'], queryFn: () => googleService.status(), staleTime: 60_000, retry: false });

export function useGoogleSync() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['google-sync'],
    mutationFn: () => syncAll(),
    onSettled: (result) => {
      const changed = result && result.imported + result.updated + result.removed > 0;
      // Só recarrega as telas quando algo mudou aqui; o status muda sempre.
      const keys = changed ? ['google', 'events', 'calendar', 'dashboard', 'reports', 'reminders', 'event-plans'] : ['google'];
      return Promise.all(keys.map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
    },
  });
}

export function useGoogleDisconnect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => googleService.disconnect(),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['google'] }),
  });
}

function canSync(status: GoogleStatus | undefined): status is GoogleStatus {
  return !!status?.connected && !status.needsReconnect;
}

/**
 * Sincroniza sozinho enquanto o app está aberto: ao abrir, ao voltar para a aba e depois de mexer na agenda.
 * Falhas ficam registradas no status e aparecem em Configurações, sem interromper quem está usando.
 */
export function useGoogleAutoSync() {
  const { data: status } = useGoogleStatus();
  const { mutateAsync } = useGoogleSync();
  const latest = useRef(status);
  latest.current = status;
  const running = useRef(false);
  const again = useRef(false);

  const run = useCallback(async () => {
    if (!canSync(latest.current)) return;
    if (running.current) { again.current = true; return; }
    running.current = true;
    try {
      do {
        again.current = false;
        await mutateAsync();
      } while (again.current);
    } catch {
      // o servidor guarda o motivo no status
    } finally {
      running.current = false;
    }
  }, [mutateAsync]);

  const runIfStale = useCallback(() => {
    const last = latest.current?.lastSyncAt;
    if (!last || Date.now() - Date.parse(last) > STALE_AFTER) void run();
  }, [run]);

  const ready = canSync(status);
  useEffect(() => { if (ready) runIfStale(); }, [ready, runIfStale]);

  useEffect(() => {
    let timer: number | undefined;
    const changed = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void run(), 1500);
    };
    const visible = () => { if (document.visibilityState === 'visible') runIfStale(); };
    window.addEventListener(AGENDA_CHANGED, changed);
    document.addEventListener('visibilitychange', visible);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(AGENDA_CHANGED, changed);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [run, runIfStale]);
}
