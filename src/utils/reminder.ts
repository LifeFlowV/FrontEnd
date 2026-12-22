import type { Reminder, ReminderType } from '../types/reminder';
import { formatDate, toISODate } from './format';

export const reminderTypeLabels: Record<ReminderType, string> = {
  TASK: 'Tarefa', EVENT: 'Compromisso', BILL: 'Conta', RECURRING_BILL: 'Conta recorrente', DEBT_INSTALLMENT: 'Parcela de dívida', INVOICE_DUE: 'Fatura do cartão',
};

export const reminderLinks: Record<ReminderType, string> = {
  TASK: '/agenda/tarefas', EVENT: '/agenda/calendario', BILL: '/financas/transacoes', RECURRING_BILL: '/financas/transacoes',
  DEBT_INSTALLMENT: '/financas/dividas', INVOICE_DUE: '/financas/cartoes',
};

const isMoney = (r: Reminder) => r.type !== 'TASK' && r.type !== 'EVENT';

/** "Vence amanhã", "Atrasada há 3 dias", "Hoje às 14:00"… */
export function whenLabel(r: Reminder): string {
  const time = r.startTime ? ` às ${r.startTime.slice(0, 5)}` : '';
  const near = r.daysUntil === 0 ? 'hoje' : r.daysUntil === 1 ? 'amanhã' : r.daysUntil === -1 ? 'ontem' : null;
  const days = Math.abs(r.daysUntil);
  if (isMoney(r)) {
    const incoming = r.direction === 'IN';
    if (r.overdue) return `${incoming ? 'Esperado' : 'Venceu'} ${near ?? `há ${days} dias`}`;
    return `${incoming ? 'A receber' : 'Vence'} ${near ?? `em ${days} dias`}`;
  }
  if (r.overdue) return `Atrasada ${near === 'ontem' ? 'desde ontem' : `há ${days} dias`}`;
  const text = near ?? `em ${days} dias`;
  return `${text[0].toUpperCase()}${text.slice(1)}${time}`;
}

export function groupReminders(items: Reminder[]) {
  return [
    { title: 'Atrasados', items: items.filter((r) => r.daysUntil < 0) },
    { title: 'Hoje', items: items.filter((r) => r.daysUntil === 0) },
    { title: 'Próximos dias', items: items.filter((r) => r.daysUntil > 0) },
  ].filter((g) => g.items.length > 0);
}

export interface PendingNotification { ids: string[]; title: string; body: string }

/** Antecedência do segundo aviso para itens com horário. */
export const SOON_MINUTES = 60;

/**
 * O que ainda não foi avisado neste aparelho: uma vez quando o lembrete passa a valer e, para itens com horário,
 * outra vez na última hora antes de começar. Muitos itens de uma vez viram um único resumo.
 */
export function pendingNotifications(items: Reminder[], now: Date, sent: ReadonlySet<string>): PendingNotification[] {
  const today = toISODate(now);
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const out: PendingNotification[] = [];
  for (const r of items) {
    let soon = false;
    if (r.startTime && r.date === today) {
      const [h, m] = r.startTime.split(':').map(Number);
      const left = h * 60 + m - minutesNow;
      soon = left >= 0 && left <= SOON_MINUTES;
    }
    const ids: string[] = [];
    if (!sent.has(r.key)) ids.push(r.key);
    if (soon && !sent.has(`${r.key}#hora`)) ids.push(`${r.key}#hora`);
    if (ids.length === 0) continue;
    out.push({ ids, title: r.title, body: `${reminderTypeLabels[r.type]} · ${whenLabel(r)} (${formatDate(r.date)})` });
  }
  if (out.length <= 3) return out;
  return [{ ids: out.flatMap((n) => n.ids), title: `${out.length} lembretes no Tempo e Troco`, body: out.slice(0, 3).map((n) => n.title).join(', ') + '…' }];
}
