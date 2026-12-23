import { CalendarDays, CreditCard, HandCoins, ListChecks, Receipt, Repeat, Target, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { InlineError, InlineLoading } from '../../components/ScreenMessage';
import { useAgendaMutations, useCalendarItems } from '../../hooks/useResources';
import { useToast } from '../../hooks/useToast';
import { itemTypeLabels, type CalendarItem, type CalendarItemType } from '../../types/agenda';
import { friendlyDate, formatBRL, todayISO, toISODate } from '../../utils/format';
import { errorMessage } from '../../utils/forms';
import { groupByDay } from './summary';

const ICONS: Record<CalendarItemType, LucideIcon> = { TASK: ListChecks, EVENT: CalendarDays, BILL: Receipt, RECURRING_BILL: Repeat, DEBT_INSTALLMENT: HandCoins, INVOICE_DUE: CreditCard, GOAL: Target };
const LIMIT = 12;

function inDays(n: number) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

/** Agenda e dinheiro na mesma linha do tempo: o que acontece e o que vence nos próximos 7 dias. */
export function Upcoming() {
  const query = useCalendarItems(todayISO(), inDays(7), '', '', '');
  const agenda = useAgendaMutations();
  const toast = useToast();
  const open = (query.data ?? []).filter((i) => !i.done && i.status !== 'CANCELED');
  const days = groupByDay(open);
  let shown = 0;

  const conclude = async (item: CalendarItem) => {
    try {
      await agenda.taskStatus.mutateAsync({ id: item.sourceId, status: 'DONE', occurrence: item.occurrenceDate });
      toast.success('Tarefa concluída.');
    } catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <section className="card" aria-labelledby="upcoming-title">
      <div className="card-head">
        <h2 id="upcoming-title">Próximos 7 dias</h2>
        <Link to="/agenda/calendario">Ver calendário</Link>
      </div>
      {query.isLoading ? <InlineLoading label="Carregando a agenda…" />
        : query.isError ? <InlineError message="Não foi possível carregar os próximos dias." onRetry={() => void query.refetch()} />
        : open.length === 0 ? <p className="muted">Nada marcado e nada vencendo. Use o botão Novo para anotar um compromisso.</p>
        : (
          <div className="timeline">
            {days.map((day) => {
              const items = day.items.slice(0, Math.max(0, LIMIT - shown));
              shown += items.length;
              if (items.length === 0) return null;
              return (
                <div key={day.date} className="timeline-day">
                  <h3>{friendlyDate(day.date)}</h3>
                  <ul>
                    {items.map((item) => {
                      const Icon = ICONS[item.type];
                      return (
                        <li key={item.id} className="timeline-item">
                          {item.type === 'TASK' ? (
                            <input type="checkbox" className="timeline-check" aria-label={`Concluir ${item.title}`} checked={false} onChange={() => void conclude(item)} />
                          ) : (
                            <span className={`timeline-icon kind-${item.type}`} aria-hidden="true"><Icon size={16} /></span>
                          )}
                          <span className="timeline-main">
                            <span>{item.title}</span>
                            <small className="muted">
                              {item.startTime ? `${item.startTime.slice(0, 5)} · ` : ''}{itemTypeLabels[item.type]}
                              {item.conflict && <span className="warn"> · conflito de horário</span>}
                            </small>
                          </span>
                          {item.amount !== null && <span className={`num-inline ${item.direction === 'IN' ? 'pos' : ''}`}>{item.direction === 'IN' ? '+ ' : ''}{formatBRL(item.amount)}</span>}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
            {open.length > LIMIT && <p className="muted small">E mais {open.length - LIMIT} no calendário.</p>}
          </div>
        )}
    </section>
  );
}
