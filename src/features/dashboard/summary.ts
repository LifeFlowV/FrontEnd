import type { CalendarItem } from '../../types/agenda';

const cents = (v: number) => Math.round(v * 100);

/**
 * Quanto sobra depois de separar o que já tem destino:
 * saldo das contas − guardado para eventos e metas − a pagar neste mês − atrasadas de meses anteriores.
 * Receitas que ainda vão entrar ficam de fora, de propósito.
 * {@code held} é o guardado que ainda não está nas contas a pagar: veja {@link heldOutsideBills}.
 */
export function freeThisMonth(v: { balance: number; held: number; goals?: number; billsToPay: number; earlierOverdue: number }): number {
  return (cents(v.balance) - cents(v.held) - cents(v.goals ?? 0) - cents(v.billsToPay) - cents(v.earlierOverdue)) / 100;
}

/** O que foi guardado para uma conta que já está em "a pagar" sai daqui, para não ser descontado duas vezes. */
export function heldOutsideBills(totalHeld: number, totalHeldInBills = 0): number {
  return Math.max(0, cents(totalHeld) - cents(totalHeldInBills)) / 100;
}

/** Soma o que ainda está em aberto para pagar (itens de saída não concluídos). */
export function openOutTotal(items: CalendarItem[]): number {
  return items.filter((i) => !i.done && i.direction === 'OUT').reduce((sum, i) => sum + cents(i.amount ?? 0), 0) / 100;
}

/** Agrupa por dia, em ordem de data e horário (itens sem horário vêm primeiro). */
export function groupByDay(items: CalendarItem[]): { date: string; items: CalendarItem[] }[] {
  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? ''));
  const days: { date: string; items: CalendarItem[] }[] = [];
  sorted.forEach((item) => {
    const last = days[days.length - 1];
    if (last?.date === item.date) last.items.push(item);
    else days.push({ date: item.date, items: [item] });
  });
  return days;
}
