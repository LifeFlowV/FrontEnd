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
import { eventService } from '../services/agendaService';
import { eventStatusLabels, type EventInput } from '../types/agenda';
import type { PlanSummary } from '../types/eventPlan';
import { daysLabel } from '../utils/eventPlan';
import { formatBRL, formatDate, todayISO } from '../utils/format';

export function EventPlansPage() {
  const [params, setParams] = useSearchParams();
  const eventId = params.get('evento');
  return eventId ? <Detail eventId={eventId} /> : <Overview open={(id) => setParams({ evento: id })} />;
}

function Detail({ eventId }: { eventId: string }) {
  const plan = useEventPlan(eventId);
  return (
    <>
      <p><Link to="/agenda/custos"><ArrowLeft size={14} aria-hidden="true" /> Todos os eventos</Link></p>
      {plan.isLoading ? <InlineLoading label="Carregando o planejamento…" />
        : plan.isError || !plan.data ? <InlineError message="Não foi possível carregar o planejamento deste evento." onRetry={() => void plan.refetch()} />
        : <EventPlanDetail key={plan.data.eventId} plan={plan.data} />}
    </>
  );
}

function Overview({ open }: { open: (eventId: string) => void }) {
  const overview = useEventPlansOverview();
  const today = todayISO();
  const events = useQuery({ queryKey: ['events', 'plannable', today], queryFn: () => eventService.list(today) });
  const agenda = useAgendaMutations();
  const [creating, setCreating] = useState(false);
  const data = overview.data;
  const planned = new Set(data?.events.map((e) => e.eventId));
  const available = (events.data ?? []).filter((e) => !e.recurrence && e.status === 'SCHEDULED' && !planned.has(e.id));

  const create = async (input: EventInput) => {
    const saved = await agenda.createEvent.mutateAsync(input);
    setCreating(false);
    open(saved.id);
  };

  return (
    <>
      <header className="page-header page-header-row">
        <div><h1>Custos de eventos</h1><p className="muted">Estime quanto um compromisso vai custar e guarde o dinheiro antes da data.</p></div>
        <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}><Plus size={16} aria-hidden="true" /> Novo evento</button>
      </header>

      {available.length > 0 && (
        <section className="card">
          <SelectField label="Planejar um evento que já está na agenda" value="" onChange={(e) => e.target.value && open(e.target.value)}
            options={[{ value: '', label: 'Selecione um evento' }, ...available.map((e) => ({ value: e.id, label: `${formatDate(e.date)} · ${e.title}` }))]} />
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
              {data.available < 0 && <span className="small neg">Você guardou mais do que há nas contas.</span>}</div>
            <div className="card stat"><span className="muted small">Falta guardar</span><strong>{formatBRL(data.totalToReserve)}</strong></div>
          </section>
          <ul className="budget-list">{data.events.map((e) => <PlanCard key={e.eventId} plan={e} />)}</ul>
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
      <div className="budget-head"><div><h2><Link to={`/agenda/custos?evento=${plan.eventId}`}>{plan.title}</Link></h2>
        <p className="muted small">{formatDate(plan.date)} · {open ? daysLabel(plan.daysUntil) : eventStatusLabels[plan.status].toLowerCase()}</p></div></div>
      {open && <div className="progress" role="img" aria-label={`${covered}% do custo coberto`}><div style={{ width: `${covered}%` }} /></div>}
      <div className="budget-totals">
        <span>Estimado <strong>{formatBRL(plan.estimated)}</strong></span>
        {!open ? <span>Pago <strong>{formatBRL(plan.paid)}</strong></span>
          : plan.toReserve > 0 ? <span className="warn">Falta guardar {formatBRL(plan.toReserve)}</span> : <span className="pos">Coberto</span>}
      </div>
    </li>
  );
}
