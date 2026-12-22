import type { ImportEntry, ImportResult, ImportSummary, StatementLine, StatementPreview, UndoResult } from '../types/statement';
import { api } from './api';

export const statementService = {
  preview: (accountId: string, lines: StatementLine[]) => api<StatementPreview>('/imports/preview', { method: 'POST', body: { accountId, lines } }),
  importEntries: (accountId: string, entries: ImportEntry[]) => api<ImportResult>('/imports', { method: 'POST', body: { accountId, entries } }),
  recent: () => api<ImportSummary[]>('/imports'),
  undo: (id: string) => api<UndoResult>(`/imports/${id}/undo`, { method: 'POST' }),
};
