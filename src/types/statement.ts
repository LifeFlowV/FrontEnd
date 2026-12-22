/** Linha lida do arquivo de extrato. Valor positivo é entrada, negativo é saída. */
export interface StatementLine { ref: string; date: string; amount: number; description: string }

export type LineStatus = 'NEW' | 'IMPORTED' | 'REGISTERED' | 'PLANNED' | 'RECURRING' | 'INVOICE' | 'DEBT' | 'BEFORE_OPENING' | 'FUTURE';

export interface LinePreview {
  ref: string;
  status: LineStatus;
  matchId: string | null;
  matchDescription: string | null;
  matchDate: string | null;
  suggestedCategoryId: string | null;
}

export interface StatementPreview { openingDate: string; lines: LinePreview[] }

export type ImportAction = 'CREATE' | 'SETTLE_PLANNED' | 'SETTLE_RECURRING';

export interface ImportEntry {
  line: StatementLine;
  action: ImportAction;
  categoryId: string | null;
  matchId: string | null;
  matchDate: string | null;
}

export interface ImportResult { created: number; settled: number; skipped: number }
