import { describe, expect, it } from 'vitest';
import type { CalendarItem } from '../../types/agenda';
import { friendlyDate, plural, shiftMonth } from '../../utils/format';
import { freeThisMonth, groupByDay, heldOutsideBills, openOutTotal } from './summary';

const item = (over: Partial<CalendarItem>): CalendarItem => ({
  id: 'x', type: 'BILL', sourceId: 'x', title: 'x', date: '2026-12-22', startTime: null, endTime: null, allDay: true, status: 'PLANNED', done: false,
  amount: 10, direction: 'OUT', recurring: false, occurrenceDate: null, conflict: false, priority: null, location: null, overdue: false, categoryId: null, editable: true, ...over,
});

describe('resumo do início', () => {
  it('desconta reserva, contas do mês e atrasadas sem erro de ponto flutuante', () => {
    expect(freeThisMonth({ balance: 1000.3, held: 200.1, billsToPay: 100.1, earlierOverdue: 0.1 })).toBe(700);
  });
  it('não separa de novo o que foi guardado para uma conta que já está em "a pagar"', () => {
    const held = heldOutsideBills(300.1, 200.1);
    expect(held).toBe(100);
    expect(freeThisMonth({ balance: 1000, held, billsToPay: 200.1, earlierOverdue: 0 })).toBe(699.9);
    expect(heldOutsideBills(50)).toBe(50);
  });
  it('fica negativo quando falta dinheiro', () => {
    expect(freeThisMonth({ balance: 50, held: 0, billsToPay: 80, earlierOverdue: 0 })).toBe(-30);
  });
  it('soma só saídas em aberto', () => {
    expect(openOutTotal([item({}), item({ done: true }), item({ direction: 'IN' }), item({ amount: 0.2 })])).toBe(10.2);
  });
  it('agrupa por dia em ordem de data e horário', () => {
    const days = groupByDay([item({ id: 'c', date: '2026-12-23' }), item({ id: 'b', startTime: '09:00' }), item({ id: 'a' })]);
    expect(days.map((d) => d.items.map((i) => i.id))).toEqual([['a', 'b'], ['c']]);
  });
  it('escreve datas próximas por extenso e respeita a virada do ano', () => {
    expect(friendlyDate('2026-12-22', '2026-12-22')).toBe('Hoje');
    expect(friendlyDate('2027-01-01', '2026-12-31')).toBe('Amanhã');
    expect(friendlyDate('2027-01-05', '2026-12-22')).toContain('2027');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(plural(1, 'item', 'itens')).toBe('1 item');
    expect(plural(0, 'item', 'itens')).toBe('0 itens');
  });
});

describe('metas no "livre até o fim do mês"', () => {
  it('desconta o guardado nas metas além do guardado para eventos', () => {
    expect(freeThisMonth({ balance: 1000, held: 100, goals: 250.5, billsToPay: 200, earlierOverdue: 0 })).toBe(449.5);
  });
});
