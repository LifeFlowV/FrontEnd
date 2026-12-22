import { Bell } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useBrowserNotifications, useNotificationPreference } from '../hooks/useBrowserNotifications';
import { useReminders } from '../hooks/useReminders';

export function ReminderBell() {
  const { user } = useAuth();
  const { enabled } = useNotificationPreference(user?.id);
  const reminders = useReminders(enabled);
  useBrowserNotifications(user?.id, enabled, reminders.data?.items);
  const count = reminders.data?.items.length ?? 0;
  const label = count === 0 ? 'Lembretes' : `Lembretes: ${count} ${count === 1 ? 'pendente' : 'pendentes'}`;
  return (
    <NavLink to="/lembretes" className="reminder-bell" aria-label={label} title={label}>
      <Bell size={20} aria-hidden="true" />
      {count > 0 && <span className="reminder-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
    </NavLink>
  );
}
