import { describe, expect, it } from 'vitest';
import { calendarStatusLabel } from './agenda';

describe('calendarStatusLabel', () => {
  it('traduz o status conforme o tipo do item', () => {
    expect(calendarStatusLabel({ type: 'EVENT', status: 'SCHEDULED' })).toBe('Agendado');
    expect(calendarStatusLabel({ type: 'TASK', status: 'IN_PROGRESS' })).toBe('Em andamento');
    expect(calendarStatusLabel({ type: 'BILL', status: 'PLANNED' })).toBe('Planejada');
    expect(calendarStatusLabel({ type: 'DEBT_INSTALLMENT', status: 'PARTIAL' })).toBe('Parcial');
    expect(calendarStatusLabel({ type: 'INVOICE_DUE', status: 'OPEN' })).toBe('Aberta');
  });
});
