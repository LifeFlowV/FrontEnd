import { Bell, CalendarDays, CreditCard, HandCoins, ListChecks, Repeat, Wallet, X, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, InlineError, InlineLoading } from '../components/ScreenMessage';
import { ReminderSettingsPanel } from '../features/reminders/ReminderSettingsPanel';
import { useReminderMutations, useReminders } from '../hooks/useReminders';
import { useToast } from '../hooks/useToast';
import type { Reminder, ReminderType } from '../types/reminder';
import { formatBRL, formatDate } from '../utils/format';
import { groupReminders, reminderLinks, reminderTypeLabels, whenLabel } from '../utils/reminder';

const icons: Record<ReminderType, LucideIcon> = {
  TASK: ListChecks, EVENT: CalendarDays, BILL: Wallet, RECURRING_BILL: Repeat, DEBT_INSTALLMENT: HandCoins, INVOICE_DUE: CreditCard,
};

export function RemindersPage() {
  const reminders = useReminders();
  const { dismiss, restore } = useReminderMutations();
  const toast = useToast();
  const data = reminders.data;
  const failed = () => toast.error('Não foi possível atualizar os lembretes.');

  return (
    <>
      <header className="page-header"><h1>Lembretes</h1><p className="muted">Compromissos, tarefas e contas que pedem sua atenção.</p></header>

      {reminders.isLoading ? <InlineLoading label="Carregando lembretes…" /> : !data ? (
        <InlineError message="Não foi possível carregar os lembretes." onRetry={() => void reminders.refetch()} />
      ) : (
        <>
          {data.items.length === 0 ? (
            <section className="card"><EmptyState icon={<Bell size={22} />} title="Nada pendente por agora">
              <p className="muted">Os avisos aparecem aqui conforme as datas se aproximam.</p></EmptyState></section>
          ) : groupReminders(data.items).map((group) => (
            <section key={group.title} className="card">
              <h2>{group.title}</h2>
              <ul className="reminder-list">
                {group.items.map((r) => (
                  <Row key={r.key} reminder={r} disabled={dismiss.isPending} onDismiss={() => dismiss.mutate([r.key], { onError: failed })} />
                ))}
              </ul>
            </section>
          ))}
          {data.dismissed > 0 && (
            <p className="muted small">
              {data.dismissed === 1 ? '1 lembrete dispensado.' : `${data.dismissed} lembretes dispensados.`}{' '}
              <button type="button" className="btn btn-sm" disabled={restore.isPending} onClick={() => restore.mutate(undefined, { onError: failed })}>Mostrar de novo</button>
            </p>
          )}
        </>
      )}

      <ReminderSettingsPanel />
    </>
  );
}

function Row({ reminder: r, onDismiss, disabled }: { reminder: Reminder; onDismiss: () => void; disabled: boolean }) {
  const Icon = icons[r.type];
  return (
    <li>
      <span className={`reminder-icon${r.overdue ? ' neg' : ''}`} aria-hidden="true"><Icon size={18} /></span>
      <div className="reminder-text">
        <Link to={reminderLinks[r.type]}>{r.title}</Link>
        <span className="muted small">
          <span className={r.overdue ? 'neg' : r.daysUntil === 0 ? 'warn' : undefined}>{whenLabel(r)}</span>
          {' · '}{reminderTypeLabels[r.type]}{' · '}{formatDate(r.date)}{r.location ? ` · ${r.location}` : ''}
        </span>
      </div>
      {r.amount !== null && <strong className={r.direction === 'IN' ? 'pos' : undefined}>{formatBRL(r.amount)}</strong>}
      <button type="button" className="btn btn-sm" disabled={disabled} onClick={onDismiss} aria-label={`Dispensar lembrete: ${r.title}`} title="Dispensar">
        <X size={16} aria-hidden="true" />
      </button>
    </li>
  );
}
