import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Calculator, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Dialog } from '../components/Dialog';
import { SelectField } from '../components/Field';
import { EmptyState, InlineError, InlineLoading } from '../components/ScreenMessage';
import { EventForm } from '../features/agenda/AgendaForms';
import { EventPlanDetail } from '../features/eventPlans/EventPlanDetail';
import { useEventPlan, useEventPlansOverview } from '../hooks/useEventPlans';
import { useAgendaMutations } from '../hooks/useResources';
import { calendarService, eventService } from '../services/agendaService';
import { eventStatusLabels, type EventInput } from '../types/agenda';
import type { PlanSummary } from '../types/eventPlan';
import { daysLabel, planLink } from '../utils/eventPlan';
import { formatBRL, formatDate, todayISO, toISODate } from '../utils/format';

const planKey = (eventId: string, occurrence: string | null) => `${eventId}|${occurrence ?? ''}`;

export function EventPlansPage() {
  const [params, setParams] = useSearchParams();
  const eventId = params.get('evento');
  const occurrence = params.get('data');
  return eventId
    ? <Detail eventId={eventId} occurrence={occurrence} />
    : <Overview open={(id, date) => setParams(date ? { evento: id, data: date } : { evento: id })} />;
}

function Detail({ eventId, occurrence }: { eventId: string; occurrence: string | null }) {
  const plan = useEventPlan({ eventId, occurrence });
  return (
    <>
      <p><Link to="/agenda/custos"><ArrowLeft size={14} aria-hidden="true" /> Todos os eventos</Link></p>
      {plan.isLoading ? <InlineLoading label="Carregando o planejamento…" />
        : plan.isError || !plan.data ? <InlineError message="Não foi possível carregar o planejamento deste evento." onRetry={() => void plan.refetch()} />
        : <EventPlanDetail key={`${plan.data.eventId}:${plan.data.occurrenceDate}`} plan={plan.data} />}
    </>
  );
}

/** Até onde listar as próximas datas de eventos que se repetem. */
const AHEAD_DAYS = 90;

function Overview({ open }: { open: (eventId: string, occurrence: string | null) => void }) {
  const overview = useEventPlansOverview();
  const today = todayISO();
  const events = useQuery({ queryKey: ['events', 'plannable', today], queryFn: () => eventService.list(today) });
  const repeating = useQuery({
    queryKey: ['calendar', 'plannable', today],
    queryFn: () => calendarService.items(today, toISODate(new Date(Date.now() + AHEAD_DAYS * 86_400_000)), 'EVENT'),
  });
  const agenda = useAgendaMutations();
  const [creating, setCreating] = useState(false);
  const data = overview.data;
  const planned = new Set(data?.events.map((e) => planKey(e.eventId, e.occurrenceDate)));
  const available = [
    ...(events.data ?? []).filter((e) => !e.recurrence && e.status === 'SCHEDULED')
      .map((e) => ({ eventId: e.id, occurrence: null as string | null, date: e.date, title: e.title })),
    ...(repeating.data ?? []).filter((i) => i.type === 'EVENT' && i.recurring && i.status === 'SCHEDULED')
      .map((i) => ({ eventId: i.sourceId, occurrence: i.occurrenceDate, date: i.date, title: `${i.title} (repete)` })),
  ].filter((e) => !planned.has(planKey(e.eventId, e.occurrence))).sort((a, b) => a.date.localeCompare(b.date));

  const create = async (input: EventInput) => {
    const saved = await agenda.createEvent.mutateAsync(input);
    setCreating(false);
    // Em uma série, começa pela primeira data.
    open(saved.id, saved.recurrence ? saved.date : null);
  };

  return (
    <>
      <header className="page-header page-header-row">
        <div><h1>Custos de eventos</h1><p className="muted">Estime quanto um compromisso vai custar e guarde o dinheiro antes da data.</p></div>
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} aria-hidden="true" /> Novo evento</button>
      </header>

      {available.length > 0 && (
        <section className="card">
          <SelectField label="Planejar um evento que já está na agenda" value=""
            onChange={(e) => { const chosen = available.find((a) => planKey(a.eventId, a.occurrence) === e.target.value); if (chosen) open(chosen.eventId, chosen.occurrence); }}
            options={[{ value: '', label: 'Selecione um evento' }, ...available.map((e) => ({ value: planKey(e.eventId, e.occurrence), label: `${formatDate(e.date)} · ${e.title}` }))]} />
        </section>
      )}

      {overview.isLoading ? <InlineLoading label="Carregando planejamentos…" /> : overview.isError || !data ? (
        <InlineError message="Não foi possível carregar os planejamentos." onRetry={() => void overview.refetch()} />
      ) : data.events.length === 0 ? (
        <section className="card"><EmptyState icon={<Calculator size={22} />} title="Nenhum evento planejado">
          <p className="muted">Escolha um evento ou crie um novo e liste o que vai gastar.</p></EmptyState></section>
      ) : (
        <>
          <section className="summary-grid" aria-label="Totais">
            <div className="card stat"><span className="muted small">Saldo das contas</span><strong className={data.consolidatedBalance < 0 ? 'neg' : undefined}>{formatBRL(data.consolidatedBalance)}</strong></div>
            <div className="card stat"><span className="muted small">Guardado para eventos</span><strong>{formatBRL(data.totalHeld)}</strong></div>
            <div className="card stat"><span className="muted small">Disponível</span><strong className={data.available < 0 ? 'neg' : 'pos'}>{formatBRL(data.available)}</strong>
              {data.available < 0 && <span className="small neg">Você guardou mais do que há nas contas.</span>}
              {(data.goalsSaved ?? 0) > 0 && <span className="small muted">Já sem os {formatBRL(data.goalsSaved ?? 0)} das <Link to="/financas/metas">metas</Link></span>}</div>
            <div className="card stat"><span className="muted small">Falta guardar</span><strong>{formatBRL(data.totalToReserve)}</strong></div>
          </section>
          <ul className="budget-list">{data.events.map((e) => <PlanCard key={planKey(e.eventId, e.occurrenceDate)} plan={e} />)}</ul>
        </>
      )}

      <Dialog open={creating} onClose={() => setCreating(false)} title="Novo evento">
        {creating && <EventForm onSubmit={create} onCancel={() => setCreating(false)} />}
      </Dialog>
    </>
  );
}

function PlanCard({ plan }: { plan: PlanSummary }) {
  const covered = plan.estimated > 0 ? Math.min(100, Math.round(((plan.estimated - plan.toReserve) / plan.estimated) * 100)) : 0;
  const open = plan.status === 'SCHEDULED';
  return (
    <li className="card budget-card">
      <div className="budget-head"><div><h2><Link to={planLink(plan.eventId, plan.occurrenceDate)}>{plan.title}</Link></h2>
        <p className="muted small">{formatDate(plan.date)} · {plan.offSeries ? 'saiu da repetição' : open ? daysLabel(plan.daysUntil) : eventStatusLabels[plan.status].toLowerCase()}{plan.occurrenceDate && !plan.offSeries ? ' · repete' : ''}</p></div></div>
      {open && <div className="progress" role="img" aria-label={`${covered}% do custo coberto`}><div style={{ width: `${covered}%` }} /></div>}
      <div className="budget-totals">
        <span>Estimado <strong>{formatBRL(plan.estimated)}</strong></span>
        {!open ? <span>Pago <strong>{formatBRL(plan.paid)}</strong></span>
          : plan.toReserve > 0 ? <span className="warn">Falta guardar {formatBRL(plan.toReserve)}</span> : <span className="pos">Coberto</span>}
      </div>
    </li>
  );
}
