import { Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog, Dialog } from '../components/Dialog';
import { EmptyState, InlineError, InlineLoading } from '../components/ScreenMessage';
import { GoalEntryForm, GoalForm } from '../features/goals/GoalForm';
import { useGoalMutations, useGoals } from '../hooks/useGoals';
import { useToast } from '../hooks/useToast';
import type { Goal, GoalInput } from '../types/goal';
import { formatBRL, formatDate, todayISO } from '../utils/format';
import { errorMessage } from '../utils/forms';

type Dlg =
  | { kind: 'form'; goal?: Goal }
  | { kind: 'entry'; goal: Goal; withdraw: boolean }
  | { kind: 'delete'; goal: Goal }
  | null;

export function GoalsPage() {
  const query = useGoals();
  const m = useGoalMutations();
  const toast = useToast();
  const [dlg, setDlg] = useState<Dlg>(null);
  const data = query.data;
  const remaining = data?.goals.reduce((sum, g) => sum + g.remaining, 0) ?? 0;
  const perMonth = data?.goals.reduce((sum, g) => sum + (g.perMonth ?? 0), 0) ?? 0;

  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast.success(ok); } catch (e) { toast.error(errorMessage(e)); } };

  const save = async (input: GoalInput) => {
    if (dlg?.kind === 'form' && dlg.goal) await m.update.mutateAsync({ id: dlg.goal.id, input });
    else await m.create.mutateAsync(input);
    toast.success(dlg?.kind === 'form' && dlg.goal ? 'Meta salva.' : 'Meta criada.');
    setDlg(null);
  };

  return (
    <>
      <header className="page-header page-header-row">
        <div><h1>Metas</h1><p className="muted">Junte dinheiro para o que você quer. O que está guardado sai do "disponível", sem mexer no saldo das contas.</p></div>
        <button type="button" className="btn btn-primary" onClick={() => setDlg({ kind: 'form' })}><Plus size={16} aria-hidden="true" /> Nova meta</button>
      </header>

      {query.isLoading ? <InlineLoading label="Carregando metas…" /> : query.isError || !data ? (
        <InlineError message="Não foi possível carregar as metas." onRetry={() => void query.refetch()} />
      ) : data.goals.length === 0 ? (
        <section className="card"><EmptyState icon={<Target size={22} />} title="Nenhuma meta ainda">
          <p className="muted">Viagem, reserva de emergência, uma compra grande: diga quanto quer juntar.</p>
          <button type="button" className="btn btn-primary" onClick={() => setDlg({ kind: 'form' })}><Plus size={16} aria-hidden="true" /> Criar primeira meta</button>
        </EmptyState></section>
      ) : (
        <>
          <section className="summary-grid" aria-label="Totais">
            <div className="card stat"><span className="muted small">Guardado nas metas</span><strong className="pos">{formatBRL(data.totalSaved)}</strong><span className="small muted">de {formatBRL(data.totalTarget)}</span></div>
            <div className="card stat"><span className="muted small">Falta juntar</span><strong>{formatBRL(remaining)}</strong></div>
            <div className="card stat"><span className="muted small">Para cumprir os prazos</span><strong>{formatBRL(perMonth)}</strong><span className="small muted">por mês</span></div>
          </section>
          <ul className="budget-list">{data.goals.map((goal) => (
            <GoalCard key={goal.id} goal={goal}
              onSave={() => setDlg({ kind: 'entry', goal, withdraw: false })}
              onWithdraw={() => setDlg({ kind: 'entry', goal, withdraw: true })}
              onEdit={() => setDlg({ kind: 'form', goal })}
              onDelete={() => setDlg({ kind: 'delete', goal })}
              onRemoveEntry={(entryId) => void run(() => m.removeEntry.mutateAsync({ id: goal.id, entryId }), 'Lançamento excluído.')} />
          ))}</ul>
        </>
      )}

      <Dialog open={dlg?.kind === 'form'} onClose={() => setDlg(null)} title={dlg?.kind === 'form' && dlg.goal ? 'Editar meta' : 'Nova meta'}>
        {dlg?.kind === 'form' && <GoalForm initial={dlg.goal} onSubmit={save} onCancel={() => setDlg(null)} />}
      </Dialog>
      <Dialog open={dlg?.kind === 'entry'} onClose={() => setDlg(null)} title={dlg?.kind === 'entry' ? `${dlg.withdraw ? 'Retirar de' : 'Guardar em'}: ${dlg.goal.name}` : ''}>
        {dlg?.kind === 'entry' && <GoalEntryForm goal={dlg.goal} withdraw={dlg.withdraw} onCancel={() => setDlg(null)}
          onSubmit={async (amount, note) => {
            await m.addEntry.mutateAsync({ id: dlg.goal.id, input: { amount, note } });
            toast.success(amount > 0 ? 'Dinheiro guardado.' : 'Dinheiro retirado.');
            setDlg(null);
          }} />}
      </Dialog>
      <ConfirmDialog open={dlg?.kind === 'delete'} destructive confirmLabel="Excluir" title="Excluir meta?" busy={m.remove.isPending}
        message={dlg?.kind === 'delete' ? <>A meta <strong>{dlg.goal.name}</strong> e os lançamentos dela serão apagados.{dlg.goal.saved > 0 && ` Os ${formatBRL(dlg.goal.saved)} guardados voltam a contar como disponíveis.`}</> : ''}
        onCancel={() => setDlg(null)}
        onConfirm={() => dlg?.kind === 'delete' && void run(() => m.remove.mutateAsync(dlg.goal.id), 'Meta excluída.').then(() => setDlg(null))} />
    </>
  );
}

function GoalCard({ goal, onSave, onWithdraw, onEdit, onDelete, onRemoveEntry }: {
  goal: Goal; onSave: () => void; onWithdraw: () => void; onEdit: () => void; onDelete: () => void; onRemoveEntry: (id: string) => void;
}) {
  const percent = Math.min(100, Math.floor((goal.saved / goal.targetAmount) * 100));
  const reached = goal.remaining === 0;
  const late = !reached && !!goal.targetDate && goal.targetDate < todayISO();
  return (
    <li className="card budget-card">
      <div className="budget-head">
        <div><h2>{goal.name}</h2>
          <p className="muted small">{goal.targetDate ? `Até ${formatDate(goal.targetDate)}` : 'Sem prazo'}</p></div>
        <span className="row-actions">
          <button type="button" className="icon-btn" title="Editar" aria-label={`Editar ${goal.name}`} onClick={onEdit}><Pencil size={17} /></button>
          <button type="button" className="icon-btn" title="Excluir" aria-label={`Excluir ${goal.name}`} onClick={onDelete}><Trash2 size={17} /></button>
        </span>
      </div>
      <div className="progress" role="img" aria-label={`${percent}% da meta guardado`}><div style={{ width: `${percent}%` }} /></div>
      <div className="budget-totals">
        <span><strong>{formatBRL(goal.saved)}</strong> de {formatBRL(goal.targetAmount)}</span>
        {reached ? <span className="pos">Meta alcançada</span> : <span className={late ? 'neg' : undefined}>Faltam {formatBRL(goal.remaining)}</span>}
      </div>
      {goal.perMonth !== null && <p className="small muted">Guarde {formatBRL(goal.perMonth)} por mês para chegar no prazo.</p>}
      {late && <p className="small neg">O prazo passou. Edite a meta para escolher outra data.</p>}
      <div className="card-actions">
        <button type="button" className="btn btn-sm btn-primary" aria-label={`Guardar em ${goal.name}`} onClick={onSave}>Guardar</button>
        <button type="button" className="btn btn-sm" aria-label={`Retirar de ${goal.name}`} disabled={goal.saved <= 0} onClick={onWithdraw}>Retirar</button>
      </div>
      {goal.entries.length > 0 && (
        <details>
          <summary>Lançamentos ({goal.entries.length})</summary>
          <ul className="list">{[...goal.entries].reverse().map((e) => (
            <li key={e.id} className="list-row">
              <span className="list-main">{formatDate(e.date)} · {e.amount > 0 ? 'Guardado' : 'Retirado'}{e.note ? ` · ${e.note}` : ''}</span>
              <span className={`num-inline ${e.amount > 0 ? 'pos' : 'neg'}`}>{formatBRL(e.amount)}</span>
              <button type="button" className="icon-btn" title="Excluir lançamento" aria-label={`Excluir lançamento de ${formatBRL(e.amount)}`} onClick={() => onRemoveEntry(e.id)}><Trash2 size={16} /></button>
            </li>
          ))}</ul>
        </details>
      )}
    </li>
  );
}
