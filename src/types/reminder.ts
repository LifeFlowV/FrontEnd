export type ReminderType = 'TASK' | 'EVENT' | 'BILL' | 'RECURRING_BILL' | 'DEBT_INSTALLMENT' | 'INVOICE_DUE';

export interface Reminder {
  key: string;
  type: ReminderType;
  sourceId: string;
  title: string;
  date: string;
  startTime: string | null;
  amount: number | null;
  direction: 'IN' | 'OUT' | null;
  location: string | null;
  /** Dia a partir do qual o lembrete vale. */
  remindOn: string;
  daysUntil: number;
  overdue: boolean;
}

export interface Reminders { today: string; items: Reminder[]; dismissed: number }

export interface ReminderSettings {
  eventsEnabled: boolean; eventDays: number;
  tasksEnabled: boolean; taskDays: number;
  billsEnabled: boolean; billDays: number;
}
