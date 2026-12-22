import { describe, expect, it } from 'vitest';
import type { Reminder } from '../types/reminder';
import { groupReminders, pendingNotifications, whenLabel } from './reminder';

const item = (over: Partial<Reminder> = {}): Reminder => ({
  key: 'k1', type: 'EVENT', sourceId: 's', title: 'Dentista', date: '2026-12-22', startTime: null, amount: null, direction: null,
  location: null, remindOn: '2026-12-21', daysUntil: 0, overdue: false, ...over,
});
const at = (hour: number, minute = 0) => new Date(2026, 11, 22, hour, minute);

describe('whenLabel', () => {
  it('descreve compromissos com horário', () => {
    expect(whenLabel(item({ startTime: '14:00:00' }))).toBe('Hoje às 14:00');
    expect(whenLabel(item({ daysUntil: 1 }))).toBe('Amanhã');
  });
  it('descreve contas a vencer, atrasadas e a receber', () => {
    expect(whenLabel(item({ type: 'BILL', daysUntil: 3 }))).toBe('Vence em 3 dias');
    expect(whenLabel(item({ type: 'BILL', daysUntil: -2, overdue: true }))).toBe('Venceu há 2 dias');
    expect(whenLabel(item({ type: 'BILL', daysUntil: 0, direction: 'IN' }))).toBe('A receber hoje');
  });
  it('descreve tarefa atrasada', () => {
    expect(whenLabel(item({ type: 'TASK', daysUntil: -1, overdue: true }))).toBe('Atrasada desde ontem');
  });
});

describe('groupReminders', () => {
  it('separa atrasados, hoje e próximos, sem grupos vazios', () => {
    const groups = groupReminders([item({ daysUntil: -1 }), item({ daysUntil: 2 })]);
    expect(groups.map((g) => g.title)).toEqual(['Atrasados', 'Próximos dias']);
  });
});

describe('pendingNotifications', () => {
  it('avisa uma vez e de novo na última hora antes do horário', () => {
    const timed = item({ startTime: '14:00:00' });
    expect(pendingNotifications([timed], at(9), new Set())[0].ids).toEqual(['k1']);
    expect(pendingNotifications([timed], at(9), new Set(['k1']))).toEqual([]);
    expect(pendingNotifications([timed], at(13, 15), new Set(['k1']))[0].ids).toEqual(['k1#hora']);
    expect(pendingNotifications([timed], at(13, 30), new Set(['k1', 'k1#hora']))).toEqual([]);
    expect(pendingNotifications([timed], at(15), new Set(['k1']))).toEqual([]);
  });
  it('resume quando há muitos', () => {
    const many = ['a', 'b', 'c', 'd'].map((key) => item({ key, title: key }));
    const [summary, ...rest] = pendingNotifications(many, at(9), new Set());
    expect(rest).toEqual([]);
    expect(summary.title).toBe('4 lembretes no Tempo e Troco');
    expect(summary.ids).toEqual(['a', 'b', 'c', 'd']);
  });
});
