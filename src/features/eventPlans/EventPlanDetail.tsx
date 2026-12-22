import { Copy, Pencil, Receipt, Trash2, Unlink } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog, Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { useEventPlanMutations } from '../../hooks/useEventPlans';
import { useToast } from '../../hooks/useToast';
import { eventStatusLabels } from '../../types/agenda';
import type { CostItem, EventPlan } from '../../types/eventPlan';
import { daysLabel, groupCostItems } from '../../utils/eventPlan';
import { formatBRL, formatDate, parseBRL } from '../../utils/format';
import { errorMessage } from '../../utils/forms';
import { CostItemForm } from './CostItemForm';
import { ExpenseForm } from './ExpenseForm';

export function EventPlanDetail({ plan }: { plan: EventPlan }) {
  const m = useEventPlanMutations({ eventId: plan.eventId, occurrence: plan.occurrenceDate });
  const toast = useToast();
  const [editing, setEditing] = useState<CostItem | null>(null);
  const [paying, setPaying] = useState<CostItem | null>(null);
  const [removing, setRemoving] = useState<CostItem | null>(null);
  const [unlinking, setUnlinking] = useState<CostItem | null>(null);
  const [reserveAmount, setReserveAmount] = useState('');
  const [reserveNote, setReserveNote] = useState('');
  const open = plan.status === 'SCHEDULED';
  const { single, groups } = groupCostItems(plan.items);
  const groupNames = groups.map((g) => g.name);
  const covered = plan.estimated > 0 ? Math.min(100, Math.round(((plan.estimated - plan.toReserve) / plan.estimated) * 100)) : 0;

  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); toast.success(ok); return true; } catch (e) { toast.error(errorMessage(e)); return false; } };

  const moveReserve = async (sign: 1 | -1) => {
    const value = parseBRL(reserveAmount);
    if (value === null || value <= 0) { toast.error('Informe um valor válido, por exemplo 50,00.'); return; }
    const ok = await run(() => m.addReserve.mutateAsync({ amount: sign * value, note: reserveNote.trim() || null }), sign > 0 ? 'Dinheiro guardado.' : 'Dinheiro liberado.');
    if (ok) { setReserveAmount(''); setReserveNote(''); }
  };

  const row = (item: CostItem, group?: string) => (
    <li key={item.id} className="list-row">
      {group ? (
        <label className="check list-main">
          <input type="radio" name={`grupo-${group}`} checked={item.selected} onChange={() => void run(() => m.select.mutateAsync(item.id), 'Alternativa escolhida.')} />
          <span className={item.selected ? undefined : 'muted'}>{item.description}</span>
        </label>
      ) : <span className="list-main">{item.description}</span>}
      {item.transactionStatus === 'SETTLED' && <span className="chip chip-income">pago {formatBRL(item.transactionAmount ?? 0)}</span>}
      {item.transactionStatus === 'PLANNED' && <span className="chip">a pagar {formatBRL(item.transactionAmount ?? 0)}</span>}
      {item.cardPurchaseId && <span className="chip">{item.cardName} · {formatBRL(item.cardTotal ?? 0)}{(item.installments ?? 1) > 1 ? ` em ${item.installments}x` : ''}{item.cardPaid ? ` · pago ${formatBRL(item.cardPaid)}` : ''}</span>}
      <span className={`num-inline ${item.selected ? '' : 'muted'}`}>{formatBRL(item.amount)}</span>
      <span className="row-actions">
        {item.cardPurchaseId && <button type="button" className="icon-btn" title="Desfazer vínculo com a compra" aria-label={`Desfazer vínculo de ${item.description} com a compra no cartão`} onClick={() => setUnlinking(item)}><Unlink size={17} /></button>}
        {item.selected && !item.transactionId && !item.cardPurchaseId && <button type="button" className="btn btn-sm" aria-label={`Registrar despesa de ${item.description}`} onClick={() => setPaying(item)}><Receipt size={15} aria-hidden="true" /> Registrar despesa</button>}
        <button type="button" className="icon-btn" title="Editar" aria-label={`Editar ${item.description}`} onClick={() => setEditing(item)}><Pencil size={17} /></button>
        <button type="button" className="icon-btn" title="Excluir" aria-label={`Excluir ${item.description}`} onClick={() => setRemoving(item)}><Trash2 size={17} /></button>
      </span>
    </li>
  );

  return (
    <>
      <header className="page-header">
        <h1>{plan.title}</h1>
        <p className="muted">{formatDate(plan.date)} · {daysLabel(plan.daysUntil)}{plan.occurrenceDate ? ' · evento que se repete' : ''}{open || plan.offSeries ? '' : ` · ${eventStatusLabels[plan.status].toLowerCase()}`}</p>
      </header>
      {plan.offSeries && <p className="form-error" role="status">Esta data saiu da repetição do evento. A reserva foi liberada; planeje uma das datas atuais.</p>}

      <section className="summary-grid" aria-label="Resumo do planejamento">
        <div className="card stat"><span className="muted small">Custo estimado</span><strong>{formatBRL(plan.estimated)}</strong><span className="small muted">Já pago: {formatBRL(plan.paid)}</span></div>
        <div className="card stat"><span className="muted small">Guardado agora</span><strong>{formatBRL(plan.held)}</strong><span className="small muted">Reservado no total: {formatBRL(plan.reserved)}</span></div>
        <div className="card stat"><span className="muted small">Falta guardar</span><strong className={plan.toReserve > 0 ? 'warn' : 'pos'}>{formatBRL(plan.toReserve)}</strong>
          <span className="small muted">{plan.perWeek !== null ? `Cerca de ${formatBRL(plan.perWeek)} por semana` : plan.offSeries ? 'Fora da repetição' : !open ? 'Evento encerrado' : plan.toReserve > 0 ? 'Prazo encerrado' : plan.estimated > 0 ? 'Tudo coberto' : 'Liste os custos abaixo'}</span></div>
      </section>
      {plan.estimated > 0 && open && <div className="progress" style={{ marginBottom: 18 }} role="img" aria-label={`${covered}% do custo coberto`}><div style={{ width: `${covered}%` }} /></div>}

      <section className="card" aria-labelledby="itens-title">
        <h2 id="itens-title">Custos estimados</h2>
        {plan.items.length === 0 && <p className="muted">Nenhum item ainda. Comece por alimentação, hospedagem ou transporte.</p>}
        {plan.copyFrom && (
          <p><button type="button" className="btn" disabled={m.copyItems.isPending} onClick={() => void run(() => m.copyItems.mutateAsync(), 'Custos copiados.')}>
            <Copy size={16} aria-hidden="true" /> Copiar os custos de {formatDate(plan.copyFrom)}</button></p>
        )}
        {single.length > 0 && <ul className="list">{single.map((i) => row(i))}</ul>}
        {groups.map((g) => (
          <fieldset className="picker" key={g.name}>
            <legend>{g.name}: escolha uma opção</legend>
            <ul className="list">{g.items.map((i) => row(i, g.name))}</ul>
          </fieldset>
        ))}
        {!plan.offSeries && <>
          <h3 className="h3">Adicionar custo</h3>
          <CostItemForm groups={groupNames} onSubmit={async (input) => { await m.addItem.mutateAsync(input); toast.success('Item adicionado.'); }} />
        </>}
      </section>

      <section className="card" aria-labelledby="reserva-title">
        <h2 id="reserva-title">Reserva</h2>
        <p className="muted">Separe dinheiro para este evento. O saldo das contas não muda: o valor só deixa de contar como disponível.</p>
        {open ? (
          <form onSubmit={(e) => { e.preventDefault(); void moveReserve(1); }} noValidate>
            <div className="form-row">
              <Field label="Valor (R$)" inputMode="decimal" placeholder="Ex.: 50,00" value={reserveAmount} onChange={(e) => setReserveAmount(e.target.value)} />
              <Field label="Anotação (opcional)" maxLength={120} value={reserveNote} onChange={(e) => setReserveNote(e.target.value)} />
            </div>
            <div className="dialog-actions">
              <button type="button" className="btn" disabled={m.addReserve.isPending || plan.reserved <= 0} onClick={() => void moveReserve(-1)}>Liberar</button>
              <button className="btn btn-primary" disabled={m.addReserve.isPending}>Guardar</button>
            </div>
          </form>
        ) : <p className="muted">{plan.offSeries ? 'A data saiu da repetição, então a reserva foi liberada.' : 'Como o evento foi encerrado, a reserva foi liberada.'}</p>}
        {plan.reserves.length > 0 && (
          <ul className="list">{plan.reserves.map((r) => (
            <li key={r.id} className="list-row">
              <span className="list-main">{formatDate(r.date)} · {r.amount > 0 ? 'Guardado' : 'Liberado'}{r.note ? ` · ${r.note}` : ''}</span>
              <span className={`num-inline ${r.amount > 0 ? 'pos' : 'neg'}`}>{formatBRL(r.amount)}</span>
              {open && <button type="button" className="icon-btn" title="Excluir lançamento" aria-label={`Excluir lançamento de ${formatBRL(r.amount)}`} onClick={() => void run(() => m.removeReserve.mutateAsync(r.id), 'Lançamento excluído.')}><Trash2 size={17} /></button>}
            </li>
          ))}</ul>
        )}
      </section>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} title="Editar custo">
        {editing && <CostItemForm initial={editing} groups={groupNames} onCancel={() => setEditing(null)}
          onSubmit={async (input) => { await m.updateItem.mutateAsync({ id: editing.id, input }); toast.success('Item salvo.'); setEditing(null); }} />}
      </Dialog>
      <Dialog open={paying !== null} onClose={() => setPaying(null)} title={`Registrar despesa: ${paying?.description ?? ''}`}>
        {paying && <ExpenseForm item={paying} onCancel={() => setPaying(null)}
          onSubmit={async (input) => { await m.expense.mutateAsync({ id: paying.id, input }); toast.success('Despesa registrada.'); setPaying(null); }}
          onCard={async (input) => { await m.linkCard.mutateAsync({ id: paying.id, input }); toast.success('purchaseId' in input ? 'Compra vinculada.' : 'Compra lançada no cartão.'); setPaying(null); }} />}
      </Dialog>
      <ConfirmDialog open={unlinking !== null} confirmLabel="Desfazer vínculo" title="Desfazer vínculo com a compra?"
        message={<>A compra continua em Cartões. <strong>{unlinking?.description}</strong> volta a ficar em aberto neste evento.</>}
        onCancel={() => setUnlinking(null)}
        onConfirm={() => { const item = unlinking; setUnlinking(null); if (item) void run(() => m.unlinkCard.mutateAsync(item.id), 'Vínculo desfeito.'); }} />
      <ConfirmDialog open={removing !== null} destructive confirmLabel="Excluir" title="Excluir custo?" message={<>Excluir <strong>{removing?.description}</strong> da estimativa?{removing?.transactionStatus === 'PLANNED' && ' A conta a pagar registrada para este item será cancelada.'}{removing?.cardPurchaseId && ' A compra continua em Cartões.'}</>}
        onCancel={() => setRemoving(null)}
        onConfirm={() => { const item = removing; setRemoving(null); if (item) void run(() => m.removeItem.mutateAsync(item.id), 'Item excluído.'); }} />
    </>
  );
}
