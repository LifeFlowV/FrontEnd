/** Regras da conferência do extrato: o que cada linha faz por padrão e o que vai para o servidor. */
import type { ImportAction, ImportEntry, LinePreview, LineStatus, StatementLine, StatementPreview } from '../types/statement';
import { formatDate, plural } from './format';

export interface Choice { action: ImportAction | 'SKIP'; description: string; categoryId: string }
export type Choices = Record<string, Choice>;

export const isBlocked = (status: LineStatus) => status === 'IMPORTED' || status === 'BEFORE_OPENING' || status === 'FUTURE';

export function defaultChoice(info: LinePreview, line: StatementLine): Choice {
  const action = info.status === 'NEW' ? 'CREATE' : info.status === 'PLANNED' ? 'SETTLE_PLANNED' : info.status === 'RECURRING' ? 'SETTLE_RECURRING' : 'SKIP';
  return { action, description: line.description, categoryId: info.suggestedCategoryId ?? '' };
}

export function choiceOptions(status: LineStatus): { value: Choice['action']; label: string }[] {
  const skip = { value: 'SKIP' as const, label: 'Não importar' };
  switch (status) {
    case 'PLANNED': return [{ value: 'SETTLE_PLANNED', label: 'Dar baixa na prevista' }, { value: 'CREATE', label: 'Lançar como novo' }, skip];
    case 'RECURRING': return [{ value: 'SETTLE_RECURRING', label: 'Dar baixa na recorrente' }, { value: 'CREATE', label: 'Lançar como novo' }, skip];
    case 'NEW': return [{ value: 'CREATE', label: 'Importar' }, skip];
    default: return [skip, { value: 'CREATE', label: 'Lançar mesmo assim' }];
  }
}

/** Explica por que a linha não entra como um lançamento novo. */
export function statusText(info: LinePreview): string {
  const what = info.matchDescription ? `"${info.matchDescription}"` : '';
  const when = info.matchDate ? ` de ${formatDate(info.matchDate)}` : '';
  switch (info.status) {
    case 'IMPORTED': return 'Já importada antes.';
    case 'REGISTERED': return `Parece já lançada: ${what}${when}.`;
    case 'PLANNED': return `Conta prevista: ${what}, vencimento${when}.`;
    case 'RECURRING': return `Conta recorrente: ${what}, vencimento${when}.`;
    case 'INVOICE': return `Parece o pagamento da ${what}. Registre em Cartões para não contar a despesa duas vezes.`;
    case 'DEBT': return `Parece a ${what}. Registre o pagamento em Dívidas.`;
    case 'BEFORE_OPENING': return 'Anterior ao saldo inicial da conta.';
    case 'FUTURE': return 'Data futura: ainda não saiu nem entrou.';
    default: return '';
  }
}

/** Troca o sinal (há bancos que exportam saídas como positivas). A identificação da linha não muda. */
export const invert = (lines: StatementLine[]) => lines.map((l) => ({ ...l, amount: -l.amount }));

export function toEntries(lines: StatementLine[], preview: StatementPreview, choices: Choices): ImportEntry[] {
  return lines.flatMap((line, i) => {
    const info = preview.lines[i];
    const choice = choices[line.ref];
    if (!info || !choice || choice.action === 'SKIP' || isBlocked(info.status)) return [];
    const create = choice.action === 'CREATE';
    return [{
      line: create ? { ...line, description: choice.description.trim() || line.description } : line,
      action: choice.action,
      categoryId: create ? choice.categoryId || null : null,
      matchId: create ? null : info.matchId,
      matchDate: create ? null : info.matchDate,
    }];
  });
}

/** O que desfazer uma importação faz, em palavras. */
export function undoText(removed: number, reopened: number): string {
  const parts = [
    removed > 0 && plural(removed, 'lançamento estornado', 'lançamentos estornados'),
    reopened > 0 && plural(reopened, 'conta de volta a prevista', 'contas de volta a previstas'),
  ].filter(Boolean);
  return parts.length ? parts.join(' e ') : 'nada a mudar';
}
