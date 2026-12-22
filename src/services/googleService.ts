import type { GoogleStatus, GoogleSyncResult } from '../types/google';
import { api } from './api';

export const googleService = {
  status: () => api<GoogleStatus>('/google/status'),
  connect: () => api<{ url: string }>('/google/connect', { method: 'POST' }),
  sync: () => api<GoogleSyncResult>('/google/sync', { method: 'POST' }),
  disconnect: () => api<void>('/google/connection', { method: 'DELETE' }),
};

const EMPTY: GoogleSyncResult = { imported: 0, sent: 0, updated: 0, removed: 0, failed: 0, pending: false };

/** O servidor faz um pedaço por vez quando há muita coisa; repete até terminar. */
export async function syncAll(step: () => Promise<GoogleSyncResult> = googleService.sync): Promise<GoogleSyncResult> {
  const total = { ...EMPTY };
  for (let round = 0; round < 10; round++) {
    const result = await step();
    total.imported += result.imported;
    total.sent += result.sent;
    total.updated += result.updated;
    total.removed += result.removed;
    total.failed = result.failed;
    total.pending = result.pending;
    if (!result.pending) break;
  }
  return total;
}
