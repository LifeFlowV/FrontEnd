import { Suspense, lazy, useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, ChevronRight, CircleAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { MonthSwitcher } from '../components/MonthSwitcher';
import { InlineError, InlineLoading } from '../components/ScreenMessage';
import { ChartCard, monthLabel } from '../features/charts/ChartCard';
import { GettingStarted } from '../features/dashboard/GettingStarted';
import { Upcoming } from '../features/dashboard/Upcoming';
import { freeThisMonth, heldOutsideBills, openOutTotal } from '../features/dashboard/summary';
import { useAuth } from '../hooks/useAuth';
import { useEventPlansOverview } from '../hooks/useEventPlans';
import { useAccounts, useBudgets, useCalendarItems, useDashboard } from '../hooks/useResources';
import { daysLabel, planLink } from '../utils/eventPlan';
import { currentMonth, formatBRL, formatDate, formatLongDate, monthRange, plural, toISODate } from '../utils/format';

// Os gráficos ficam no fim da tela e a biblioteca deles é grande: carregam depois dos números.
const IncomeExpenseChart = lazy(() => import('../features/charts/Charts').then((m) => ({ default: m.IncomeExpenseChart })));
const HorizontalBars = lazy(() => import('../features/charts/Charts').then((m) => ({ default: m.HorizontalBars })));
const LineSeries = lazy(() => import('../features/charts/Charts').then((m) => ({ default: m.LineSeries })));
const Chart = ({ children }: { children: ReactNode }) => <Suspense fallback={<div style={{ height: 240 }} />}>{children}</Suspense>;

function Stat({ label, value, tone, to, hint }: { label: string; value: string; tone?: 'pos' | 'neg'; to?: string; hint?: string }) {
  const body = (<><span className="muted small">{label}</span><strong className={tone}>{value}</strong>{hint && <span className="small muted">{hint}</span>}</>);
  return to ? <Link to={to} className="card stat stat-link">{body}</Link> : <div className="card stat">{body}</div>;
}

/** Contas vencidas antes deste mês (as do mês já entram em "a pagar no mês"). */
function useEarlierOverdue() {
  const range = useMemo(() => {
    const today = new Date();
    const from = new Date(today); from.setDate(from.getDate() - 180);
    const to = new Date(today.getFullYear(), today.getMonth(), 0);
    return { from: toISODate(from), to: toISODate(to) };
  }, []);
  return useCalendarItems(range.from, range.to, 'BILL,RECURRING_BILL,DEBT_INSTALLMENT,INVOICE_DUE', '', '');
}

export function DashboardPage() {
  const { user } = useAuth();
  const [month, setMonth] = useState(currentMonth());
  const isCurrent = month === currentMonth();
  const dash = useDashboard(month);
  const budgets = useBudgets(month);
  const plans = useEventPlansOverview();
  const accounts = useAccounts(false);
  const earlier = useEarlierOverdue();
  const d = dash.data;
  const range = useMemo(() => { const [y, m] = month.split('-').map(Number); return monthRange(new Date(y, m - 1, 1)); }, [month]);
  const txLink = (extra = '') => `/financas/transacoes?from=${range.from}&to=${range.to}${extra}`;

  const hasAccount = (accounts.data?.length ?? 0) > 0;
  const hasMovement = !!d && (d.billsToPay > 0 || d.incomeVsExpense.some((p) => p.income !== 0 || p.expense !== 0));
  const hasPlan = (plans.data?.events.length ?? 0) > 0;
  const starting = !!d && accounts.isSuccess && budgets.isSuccess && (!hasAccount || (!hasMovement && !hasPlan));

  const noAccountYet = accounts.isSuccess && !hasAccount;
  const heldInBills = plans.data?.totalHeldInBills ?? 0;
  const held = heldOutsideBills(plans.data?.totalHeld ?? 0, heldInBills);
  const earlierOverdue = openOutTotal(earlier.data ?? []);
  const goalsSaved = plans.data?.goalsSaved ?? 0;
  const heroReady = !!d && plans.isSuccess && earlier.isSuccess;
  const free = heroReady ? freeThisMonth({ balance: d.consolidatedBalance, held, goals: goalsSaved, billsToPay: d.billsToPay, earlierOverdue }) : 0;
  const nextPlans = (plans.data?.events ?? []).filter((e) => e.status === 'SCHEDULED' && e.daysUntil >= 0).sort((a, b) => a.daysUntil - b.daysUntil).slice(0, 3);

  return (
    <>
      <header className="page-header page-header-row">
        <div><h1>Olá, {user?.name.split(' ')[0]}</h1><p className="muted first-upper">{formatLongDate(new Date())}</p></div>
        <MonthSwitcher month={month} onChange={setMonth} />
      </header>

      {dash.isLoading ? <InlineLoading label="Calculando seus números…" /> : dash.isError || !d ? <InlineError message="Não foi possível carregar o início. Tente novamente." onRetry={() => void dash.refetch()} /> : (
        <>
          {starting && <GettingStarted steps={[
            { done: hasAccount, title: 'Adicione uma conta ou carteira', text: 'Banco, poupança ou dinheiro, e quanto há nela hoje.', to: '/financas/contas', action: 'Adicionar' },
            { done: hasMovement, title: 'Registre uma receita ou despesa', text: 'O botão Novo faz isso de qualquer tela.', to: '/financas/transacoes', action: 'Registrar' },
            { done: hasPlan, title: 'Planeje o custo de um evento', text: 'Saiba quanto guardar antes da data.', to: '/agenda/custos', action: 'Planejar' },
            { done: (budgets.data?.length ?? 0) > 0, title: 'Defina um limite de gasto', text: 'Receba um aviso antes de passar do ponto.', to: '/financas/orcamentos', action: 'Definir' },
          ]} />}

          {isCurrent && hasAccount && (
            <section className="hero" aria-labelledby="free-title">
              <div className="hero-main">
                <h2 id="free-title">Livre até o fim do mês</h2>
                <p className={`hero-value${free < 0 ? ' negative' : ''}`}>{heroReady ? formatBRL(free) : '…'}</p>
                <p className="hero-note">{heroReady && free < 0 ? 'O que há nas contas não cobre o que já tem destino.' : 'Sem contar o que ainda vai entrar.'}{heroReady && heldInBills > 0 && ` Dos valores guardados, ${formatBRL(heldInBills)} são de contas que já estão em "a pagar".`}</p>
              </div>
              <dl className="hero-math">
                <div><dt><Link to="/financas/contas">Saldo nas contas</Link></dt><dd>{formatBRL(d.consolidatedBalance)}</dd></div>
                <div><dt><Link to="/agenda/custos">Guardado para eventos</Link></dt><dd>− {formatBRL(held)}</dd></div>
                {goalsSaved > 0 && <div><dt><Link to="/financas/metas">Guardado em metas</Link></dt><dd>− {formatBRL(goalsSaved)}</dd></div>}
                <div><dt><Link to="/agenda/calendario">A pagar neste mês</Link></dt><dd>− {formatBRL(d.billsToPay)}</dd></div>
                {earlierOverdue > 0 && <div><dt><Link to="/agenda/calendario">Atrasadas de meses anteriores</Link></dt><dd>− {formatBRL(earlierOverdue)}</dd></div>}
              </dl>
            </section>
          )}

          {isCurrent && (d.overdueCount > 0 || d.tasksOverdue > 0) && (
            <ul className="alerts" aria-label="Precisa de atenção">
              {d.overdueCount > 0 && <li><Link to="/agenda/calendario" className="alert alert-neg"><CircleAlert size={18} aria-hidden="true" />
                <span><strong>{plural(d.overdueCount, 'conta vencida', 'contas vencidas')}</strong> · {formatBRL(d.overdueAmount)}</span><ChevronRight size={16} aria-hidden="true" /></Link></li>}
              {d.tasksOverdue > 0 && <li><Link to="/agenda/tarefas" className="alert alert-warn"><AlertTriangle size={18} aria-hidden="true" />
                <span><strong>{plural(d.tasksOverdue, 'tarefa atrasada', 'tarefas atrasadas')}</strong></span><ChevronRight size={16} aria-hidden="true" /></Link></li>}
            </ul>
          )}

          {!noAccountYet && <section className="summary-grid summary-month" aria-label="Resumo do mês">
            <Stat label="Entrou no mês" value={formatBRL(d.monthIncome)} tone={d.monthIncome > 0 ? 'pos' : undefined} to={txLink('&type=INCOME&status=SETTLED')} />
            <Stat label="Saiu no mês" value={formatBRL(d.monthExpense)} tone={d.monthExpense > 0 ? 'neg' : undefined} to={txLink('&type=EXPENSE&status=SETTLED')} hint="Com as parcelas do cartão" />
            <Stat label="Resultado" value={formatBRL(d.monthResult)} tone={d.monthResult < 0 ? 'neg' : d.monthResult > 0 ? 'pos' : undefined} hint="Entrou menos saiu" />
          </section>}

          <div className="dash-columns">
            {isCurrent && <Upcoming />}
            <div className="dash-side">
              <section className="card" aria-labelledby="budget-summary-title">
                <div className="card-head"><h2 id="budget-summary-title">Orçamentos</h2><Link to="/financas/orcamentos">Gerenciar</Link></div>
                {budgets.isLoading ? <p className="muted">Carregando limites…</p> : budgets.isError ? (
                  <p className="form-error" role="alert">Não foi possível carregar os orçamentos.</p>
                ) : !budgets.data?.length ? (
                  <p className="muted">Nenhum limite definido neste mês.</p>
                ) : <ul className="meter-list">
                  {[...budgets.data].sort((a, b) => b.percentageUsed - a.percentageUsed).slice(0, 4).map((budget) => {
                    const percent = Math.max(0, budget.percentageUsed);
                    const tone = budget.status === 'EXCEEDED' ? 'neg' : budget.status === 'WARNING' ? 'budget-warning' : '';
                    return <li key={budget.id}>
                      <div className="meter-head"><span>{budget.categoryName}</span>
                        <span className={`num-inline ${tone}`}>{budget.remainingAmount >= 0 ? `Restam ${formatBRL(budget.remainingAmount)}` : `Passou ${formatBRL(-budget.remainingAmount)}`}</span></div>
                      <div className="progress" role="img" aria-label={`${Math.round(percent)}% de ${budget.categoryName} usado`}><div className={tone} style={{ width: `${Math.min(percent, 100)}%` }} /></div>
                      <span className="small muted">{formatBRL(budget.spentAmount)} de {formatBRL(budget.limitAmount)}</span>
                    </li>;
                  })}
                </ul>}
              </section>

              <section className="card" aria-labelledby="plans-title">
                <div className="card-head"><h2 id="plans-title">Eventos planejados</h2><Link to="/agenda/custos">Ver todos</Link></div>
                {nextPlans.length === 0 ? <p className="muted">Vai ter viagem, festa ou show? <Link to="/agenda/custos">Planeje o custo</Link>.</p> : (
                  <ul className="meter-list">{nextPlans.map((e) => {
                    const covered = e.estimated > 0 ? Math.min(100, Math.round(((e.estimated - e.toReserve) / e.estimated) * 100)) : 0;
                    return <li key={`${e.eventId}|${e.occurrenceDate}`}>
                      <div className="meter-head"><Link to={planLink(e.eventId, e.occurrenceDate)}>{e.title}</Link>
                        <span className={`num-inline ${e.toReserve > 0 ? 'warn' : 'pos'}`}>{e.toReserve > 0 ? `Faltam ${formatBRL(e.toReserve)}` : 'Coberto'}</span></div>
                      <div className="progress" role="img" aria-label={`${covered}% do custo coberto`}><div style={{ width: `${covered}%` }} /></div>
                      <span className="small muted">{formatDate(e.date)} · {daysLabel(e.daysUntil)}</span>
                    </li>;
                  })}</ul>
                )}
              </section>
            </div>
          </div>

          {!noAccountYet && <>
          <section className="summary-grid summary-compact" aria-label="Cartões, dívidas e tarefas">
            <Stat label="Faturas de cartão em aberto" value={formatBRL(d.openInvoices)} to="/financas/cartoes" />
            <Stat label="Dívidas: falta pagar" value={formatBRL(d.debtsRemaining)} to="/financas/dividas" />
            <Stat label="Tarefas de hoje" value={String(d.tasksToday)} to="/agenda/tarefas" hint={d.tasksToday > 0 ? plural(d.tasksDoneToday, 'concluída', 'concluídas') : undefined} />
          </section>

          <h2 className="section-title">Tendências</h2>
          <div className="chart-grid">
            <ChartCard title="Receitas e despesas" columns={['Mês', 'Receitas', 'Despesas']} rows={d.incomeVsExpense.map((p) => [monthLabel(p.month), formatBRL(p.income), formatBRL(p.expense)])}
              empty={!hasMovement}><Chart><IncomeExpenseChart data={d.incomeVsExpense} /></Chart></ChartCard>
            <ChartCard title="Para onde foi o dinheiro" columns={['Categoria', 'Valor']} rows={d.expenseByCategory.map((c) => [c.parentName ? `${c.parentName} › ${c.name}` : c.name, formatBRL(c.amount)])} empty={d.expenseByCategory.length === 0}>
              <Chart><HorizontalBars data={d.expenseByCategory.slice(0, 8).map((c) => ({ name: c.parentName ? `${c.parentName} › ${c.name}` : c.name, amount: c.amount }))} /></Chart>
            </ChartCard>
            <ChartCard title="Saldo das contas" columns={['Mês', 'Saldo']} rows={d.balanceEvolution.map((p) => [monthLabel(p.month), formatBRL(p.value)])} empty={d.balanceEvolution.every((p) => p.value === 0)}><Chart><LineSeries data={d.balanceEvolution} name="Saldo" /></Chart></ChartCard>
            <section className="card" aria-labelledby="next-title">
              <h2 id="next-title">Já previsto para os próximos meses</h2>
              {d.forecastNextMonths.every((f) => f.value === 0) ? <p className="muted">Nada previsto ainda.</p> :
                <ul className="list">{d.forecastNextMonths.map((f) => <li key={f.month} className="list-row"><span className="list-main">{monthLabel(f.month)}</span><span className="num-inline">{formatBRL(f.value)}</span></li>)}</ul>}
              <p className="muted small">Contas, obrigações recorrentes, parcelas de dívidas e faturas em aberto.</p>
            </section>
          </div>
          <p className="muted small">Mais gráficos e filtros em <Link to="/relatorios">Relatórios</Link>.</p>
          </>}
        </>
      )}
    </>
  );
}
