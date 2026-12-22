import type { ImportEntry, ImportResult, StatementLine, StatementPreview } from '../types/statement';
import { api } from './api';

export const statementService = {
  preview: (accountId: string, lines: StatementLine[]) => api<StatementPreview>('/imports/preview', { method: 'POST', body: { accountId, lines } }),
  importEntries: (accountId: string, entries: ImportEntry[]) => api<ImportResult>('/imports', { method: 'POST', body: { accountId, entries } }),
};
