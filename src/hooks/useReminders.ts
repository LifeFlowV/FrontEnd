import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { reminderService } from '../services/reminderService';
import type { ReminderSettings } from '../types/reminder';

/**
 * Só consulta periodicamente quando os avisos do navegador estão ligados: a consulta renova a sessão,
 * então quem não pediu avisos continua com a expiração normal por inatividade.
 */
export const useReminders = (poll = false) =>
  useQuery({
    queryKey: ['reminders', 'list'],
    queryFn: () => reminderService.list(),
    refetchInterval: poll ? 5 * 60_000 : false,
    refetchIntervalInBackground: poll,
  });

export const useReminderSettings = () => useQuery({ queryKey: ['reminders', 'settings'], queryFn: () => reminderService.settings() });

export function useReminderMutations() {
  const queryClient = useQueryClient();
  const onSuccess = () => queryClient.invalidateQueries({ queryKey: ['reminders'] });
  return {
    saveSettings: useMutation({ mutationFn: (input: ReminderSettings) => reminderService.saveSettings(input), onSuccess }),
    dismiss: useMutation({ mutationFn: (keys: string[]) => reminderService.dismiss(keys), onSuccess }),
    restore: useMutation({ mutationFn: () => reminderService.restore(), onSuccess }),
  };
}
