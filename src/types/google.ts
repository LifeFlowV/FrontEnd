export interface GoogleStatus {
  /** Falso quando o servidor não tem as chaves do Google: a tela nem aparece. */
  available: boolean;
  connected: boolean;
  email: string | null;
  lastSyncAt: string | null;
  needsReconnect: boolean;
  error: string | null;
}

export interface GoogleSyncResult {
  imported: number;
  sent: number;
  updated: number;
  removed: number;
  failed: number;
  /** Ainda há o que sincronizar: chame de novo. */
  pending: boolean;
}
