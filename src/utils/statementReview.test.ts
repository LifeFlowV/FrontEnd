import { describe, expect, it } from 'vitest';
import type { LinePreview, LineStatus, StatementLine } from '../types/statement';
import { defaultChoice, invert, toEntries, undoText, type Choices } from './statementReview';

const line = (ref: string, amount = -10): StatementLine => ({ ref, date: '2026-03-05', amount, description: `Linha ${ref}` });
const info = (ref: string, status: LineStatus): LinePreview => ({ ref, status, matchId: 'm1', matchDescription: 'x', matchDate: '2026-03-04', suggestedCategoryId: 'cat' });

describe('conferência do extrato', () => {
  const statuses: LineStatus[] = ['NEW', 'PLANNED', 'RECURRING', 'REGISTERED', 'INVOICE', 'DEBT', 'IMPORTED', 'BEFORE_OPENING', 'FUTURE'];
  const lines = statuses.map((s) => line(s));
  const preview = { openingDate: '2026-01-01', lines: statuses.map((s) => info(s, s)) };
  const choices: Choices = Object.fromEntries(preview.lines.map((p, i) => [p.ref, defaultChoice(p, lines[i])]));

  it('por padrão importa só o que é novo e dá baixa no que estava previsto', () => {
    const entries = toEntries(lines, preview, choices);
    expect(entries.map((e) => [e.line.ref, e.action])).toEqual([['NEW', 'CREATE'], ['PLANNED', 'SETTLE_PLANNED'], ['RECURRING', 'SETTLE_RECURRING']]);
    expect(entries[0]).toMatchObject({ categoryId: 'cat', matchId: null });
    expect(entries[1]).toMatchObject({ categoryId: null, matchId: 'm1', matchDate: '2026-03-04' });
  });

  it('linha bloqueada não é enviada mesmo que marcada', () => {
    const forced: Choices = { ...choices, IMPORTED: { action: 'CREATE', description: 'x', categoryId: '' } };
    expect(toEntries(lines, preview, forced).some((e) => e.line.ref === 'IMPORTED')).toBe(false);
  });

  it('inverter o sinal mantém a identificação', () => {
    expect(invert([line('a', -5)])).toEqual([line('a', 5)]);
  });

  it('descreve o que desfazer faz', () => {
    expect(undoText(2, 1)).toBe('2 lançamentos estornados e 1 conta de volta a prevista');
    expect(undoText(0, 0)).toBe('nada a mudar');
  });
});
