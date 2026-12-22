import type { Reminders, ReminderSettings } from '../types/reminder';
import { api } from './api';

export const reminderService = {
  list: () => api<Reminders>('/reminders'),
  settings: () => api<ReminderSettings>('/reminders/settings'),
  saveSettings: (input: ReminderSettings) => api<ReminderSettings>('/reminders/settings', { method: 'PUT', body: input }),
  dismiss: (keys: string[]) => api<void>('/reminders/dismissals', { method: 'POST', body: { keys } }),
  restore: () => api<void>('/reminders/dismissals', { method: 'DELETE' }),
};
