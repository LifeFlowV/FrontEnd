import {
  AlertTriangle, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, Ban, CheckCircle2, Clock, Copy, Download, FileUp, MoreHorizontal, Pencil, Plus, Trash2, Undo2, Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog, Dialog } from '../components/Dialog';
import { DateDialog } from '../components/DateDialog';
import { Field, SelectField } from '../components/Field';
import { FilterPanel } from '../components/FilterPanel';
import { MonthSwitcher } from '../components/MonthSwitcher';
import { EmptyState, InlineError, InlineLoading } from '../components/ScreenMessage';
import { RecurringPanel } from '../features/agenda/RecurringPanel';
import { TransactionForm } from '../features/transactions/TransactionForm';
import { TransferForm } from '../features/transactions/TransferForm';
import { useDebounced } from '../hooks/useDebounced';
import { categoryOptions, useLookups } from '../hooks/useLookups';
import { useTransactionMutations, useTransactionSummary, useTransactions } from '../hooks/useResources';
import { useToast } from '../hooks/useToast';
import { transactionService } from '../services/transactionService';
import type { Transaction, TransactionFilters, TransactionInput, TransactionStatus, TransactionType } from '../types/transaction';
import { errorMessage } from '../utils/forms';
import { currentMonth, formatBRL, formatDate, monthOfRange, monthRange, plural } from '../utils/format';
import { serializeCsv } from '../utils/csv';

type Dialogs =
  | { kind: 'form'; tx?: Transaction; template?: Transaction; type?: 'INCOME' | 'EXPENSE' }
  | { kind: 'transfer' }
  | { kind: 'actions' | 'settle' | 'reverse' | 'undo' | 'cancel' | 'delete'; tx: Transaction }
  | null;

const statusLabel: Record<TransactionStatus, string> = { PLANNED: 'Planejada', SETTLED: 'Liquidada', CANCELED: 'Cancelada' };
/** Na tela, "liquidada" vira a palavra que a pessoa usa. O CSV mantém o termo original. */
const statusText = (t: Transaction) => (t.status === 'SETTLED' ? (isCredit(t.type) ? 'Recebida' : 'Paga') : statusLabel[t.status]);
const typeLabel: Record<TransactionType, string> = { INCOME: 'Receita', EXPENSE: 'Despesa', TRANSFER_IN: 'Transferência recebida', TRANSFER_OUT: 'Transferência enviada' };
const isCredit = (t: TransactionType) => t === 'INCOME' || t === 'TRANSFER_IN';
const settledWord = (t: Transaction) => (t.type === 'INCOME' ? 'recebida' : 'paga');
/** O que volta a ficar em aberto quando um pagamento gerado é desfeito. */
const reopened = { DEBT_PAYMENT: 'a parcela da dívida', INVOICE_PAYMENT: 'a fatura do cartão', RECURRING: 'a conta recorrente' };
/** Só o que a pessoa lançou à mão: transferências, pagamentos gerados e estornos têm tela ou regra próprias. */
const canRepeat = (t: Transaction) => (t.type === 'INCOME' || t.type === 'EXPENSE') && !t.sourceType && !t.reversalOfId;
const canSettle = (t: Transaction) => t.editable && t.status === 'PLANNED';
const canReverse = (t: Transaction) => t.status === 'SETTLED' && !t.reversed && !t.reversalOfId;
/** O que aparece no menu "⋯" de cada linha, com o nome escrito. */
const menuActions = (t: Transaction) => [
  ...(t.editable ? [{ kind: 'form' as const, label: 'Editar', icon: Pencil }] : []),
  ...(canRepeat(t) ? [{ kind: 'repeat' as const, label: 'Repetir este lançamento', icon: Copy }] : []),
  ...(canReverse(t) ? [t.sourceType
    ? { kind: 'undo' as const, label: 'Desfazer pagamento', icon: Undo2 }
    : { kind: 'reverse' as const, label: 'Estornar', icon: Undo2 }] : []),
  ...(canSettle(t) ? [{ kind: 'cancel' as const, label: 'Cancelar lançamento', icon: Ban }] : []),
  ...(t.editable && t.status !== 'SETTLED' ? [{ kind: 'delete' as const, label: 'Excluir', icon: Trash2 }] : []),
];

export function TransactionsPage() {
  const [params] = useSearchParams();
  const initialRange = useMemo(() => monthRange(), []);
  const [from, setFrom] = useState(params.get('from') ?? initialRange.from);
  const [to, setTo] = useState(params.get('to') ?? initialRange.to);
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [methodId, setMethodId] = useState('');
  const [status, setStatus] = useState(params.get('status') ?? '');
  const [type, setType] = useState(params.get('type') ?? '');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('date');
  const [dir, setDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [dialog, setDialog] = useState<Dialogs>(null);

  const q = useDebounced(search.trim());
  const filters: TransactionFilters = {
    from: from || undefined, to: to || undefined, accountId: accountId || undefined, categoryId: categoryId || undefined,
    paymentMethodId: methodId || undefined, status: (status || undefined) as TransactionStatus | undefined,
    type: (type || undefined) as TransactionType | undefined, q: q || undefined,
  };
  const list = useTransactions({ ...filters, page, size: 20, sort, dir });
  const summary = useTransactionSummary(filters);
  const lookups = useLookups();
  const m = useTransactionMutations();
  const toast = useToast();

  const resetPage = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(0); };
  const accountName = (id: string) => lookups.accounts.find((a) => a.id === id)?.name ?? '—';
  const methodName = (id: string | null) => (id ? lookups.methods.find((x) => x.id === id)?.name ?? '—' : '—');

  const run = async (action: () => Promise<unknown>, success: string) => {
    try { await action(); toast.success(success); } catch (e) { toast.error(errorMessage(e)); } finally { setDialog(null); }
  };

  const saveForm = async (input: TransactionInput) => {
    if (dialog?.kind === 'form' && dialog.tx) {
      await m.update.mutateAsync({ id: dialog.tx.id, input });
      toast.success('Transação atualizada.');
    } else {
      await m.create.mutateAsync(input);
      toast.success('Transação registrada.');
    }
    setDialog(null);
  };

  const month = monthOfRange(from, to);
  const showMonth = (value: string) => {
    const [y, mo] = value.split('-').map(Number);
    const range = monthRange(new Date(y, mo - 1, 1));
    setFrom(range.from); setTo(range.to); setPage(0);
  };

  const toggleSort = (field: string) => {
    if (sort === field) setDir(dir === 'asc' ? 'desc' : 'asc'); else { setSort(field); setDir('desc'); }
    setPage(0);
  };
  const sortLabel = (field: string) => (sort === field ? (dir === 'asc' ? 'ascending' : 'descending') : 'none');

  const exportTransactions = async () => {
    setExporting(true);
    try {
      const transactions = await transactionService.listAll(filters, sort, dir);
      const csv = serializeCsv(transactions, [
        { label: 'Data de competência', value: (t) => t.competenceDate },
        { label: 'Tipo', value: (t) => typeLabel[t.type] },
        { label: 'Descrição', value: (t) => t.description },
        { label: 'Categoria', value: (t) => t.categoryId ? lookups.categoryNames.get(t.categoryId) ?? '' : '' },
        { label: 'Conta', value: (t) => accountName(t.accountId) },
        { label: 'Forma de pagamento', value: (t) => methodName(t.paymentMethodId) },
        { label: 'Status', value: (t) => statusLabel[t.status] },
        { label: 'Valor (R$)', value: (t) => t.amount.toFixed(2).replace('.', ',') },
        { label: 'Vencimento', value: (t) => t.dueDate },
        { label: 'Data de liquidação', value: (t) => t.settledDate },
        { label: 'Observações', value: (t) => t.notes },
      ]);
      const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cronograna-transacoes-${from || 'inicio'}-${to || 'fim'}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`${plural(transactions.length, 'transação exportada', 'transações exportadas')}.`);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setExporting(false);
    }
  };

  const rows = list.data?.content ?? [];
  const selected = dialog && 'tx' in dialog ? dialog.tx : undefined;

  return (
    <>
      <header className="page-header page-header-row">
        <div>
          <h1>Transações</h1>
          <p className="muted">O saldo das contas muda quando a transação é marcada como paga ou recebida.</p>
        </div>
        <div className="toolbar">
          <button className="btn btn-primary" onClick={() => setDialog({ kind: 'form', type: 'EXPENSE' })}><Plus size={18} aria-hidden="true" /> Nova transação</button>
          <button className="btn" onClick={() => setDialog({ kind: 'transfer' })}><ArrowLeftRight size={16} aria-hidden="true" /> Transferir</button>
          <Link className="btn" to="/financas/importar"><FileUp size={16} aria-hidden="true" /> Importar extrato</Link>
          <button className="btn" onClick={() => void exportTransactions()} disabled={exporting} title="Exporta todas as transações que correspondem aos filtros atuais"><Download size={16} aria-hidden="true" /> {exporting ? 'Exportando…' : 'Exportar CSV'}</button>
        </div>
      </header>

      <div className="toolbar">
        {month ? <MonthSwitcher month={month} onChange={showMonth} /> : (
          <>
            <span className="muted">Período personalizado nos filtros</span>
            <button type="button" className="btn btn-sm" onClick={() => showMonth(currentMonth())}>Voltar ao mês atual</button>
          </>
        )}
      </div>

      <section className="summary-grid summary-month" aria-label="Totais do filtro atual">
        <div className="card stat"><span className="muted small">Recebido</span><strong className="pos">{formatBRL(summary.data?.income ?? 0)}</strong><span className="small muted">Previstas: {formatBRL(summary.data?.plannedIncome ?? 0)}</span></div>
        <div className="card stat"><span className="muted small">Pago</span><strong className="neg">{formatBRL(summary.data?.expense ?? 0)}</strong><span className="small muted">Previstas: {formatBRL(summary.data?.plannedExpense ?? 0)}</span></div>
        <div className="card stat"><span className="muted small">Resultado</span><strong className={(summary.data?.result ?? 0) < 0 ? 'neg' : 'pos'}>{formatBRL(summary.data?.result ?? 0)}</strong><span className="small muted">{plural(summary.data?.count ?? 0, 'transação', 'transações')} no filtro</span></div>
      </section>

      <FilterPanel label="Filtros" activeCount={[accountId, categoryId, methodId, status, type, search].filter(Boolean).length}>
        <Field label="De" type="date" value={from} onChange={(e) => resetPage(setFrom)(e.target.value)} />
        <Field label="Até" type="date" value={to} onChange={(e) => resetPage(setTo)(e.target.value)} />
        <SelectField label="Conta" value={accountId} onChange={(e) => resetPage(setAccountId)(e.target.value)} options={[{ value: '', label: 'Todas' }, ...lookups.accounts.map((a) => ({ value: a.id, label: a.name }))]} />
        <SelectField label="Categoria" value={categoryId} onChange={(e) => resetPage(setCategoryId)(e.target.value)} options={[{ value: '', label: 'Todas' }, ...categoryOptions(lookups.categoryTree)]} />
        <SelectField label="Forma de pagamento" value={methodId} onChange={(e) => resetPage(setMethodId)(e.target.value)} options={[{ value: '', label: 'Todas' }, ...lookups.methods.map((x) => ({ value: x.id, label: x.name }))]} />
        <SelectField label="Status" value={status} onChange={(e) => resetPage(setStatus)(e.target.value)} options={[{ value: '', label: 'Todos' }, { value: 'PLANNED', label: 'Planejadas' }, { value: 'SETTLED', label: 'Liquidadas' }, { value: 'CANCELED', label: 'Canceladas' }]} />
        <SelectField label="Tipo" value={type} onChange={(e) => resetPage(setType)(e.target.value)} options={[{ value: '', label: 'Todos' }, { value: 'INCOME', label: 'Receitas' }, { value: 'EXPENSE', label: 'Despesas' }, { value: 'TRANSFER_OUT', label: 'Transferências (saídas)' }, { value: 'TRANSFER_IN', label: 'Transferências (entradas)' }]} />
        <Field label="Buscar na descrição" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0); }} placeholder="Ex.: mercado" />
      </FilterPanel>

      {list.isLoading ? (
        <InlineLoading label="Carregando transações…" />
      ) : list.isError ? (
        <InlineError message="Não foi possível carregar as transações." onRetry={() => void list.refetch()} />
      ) : rows.length === 0 ? (
        <div className="card">
          <EmptyState icon={<Wallet size={22} />} title="Nenhuma transação neste filtro">
            <p className="muted">Ajuste o período e os filtros ou registre uma nova movimentação.</p>
            <button className="btn btn-primary" onClick={() => setDialog({ kind: 'form', type: 'EXPENSE' })}><Plus size={18} aria-hidden="true" /> Nova transação</button>
          </EmptyState>
        </div>
      ) : (
        <div className="card table-card">
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Lista de transações">
            <table className="table table-stack">
              <caption className="sr-only">Lista de transações</caption>
              <thead>
                <tr>
                  <th scope="col" aria-sort={sortLabel('date')}><button className="th-btn" onClick={() => toggleSort('date')}>Data {sort === 'date' && (dir === 'asc' ? '↑' : '↓')}</button></th>
                  <th scope="col" aria-sort={sortLabel('description')}><button className="th-btn" onClick={() => toggleSort('description')}>Descrição {sort === 'description' && (dir === 'asc' ? '↑' : '↓')}</button></th>
                  <th scope="col">Categoria</th>
                  <th scope="col">Conta</th>
                  <th scope="col">Pagamento</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num" aria-sort={sortLabel('amount')}><button className="th-btn" onClick={() => toggleSort('amount')}>Valor {sort === 'amount' && (dir === 'asc' ? '↑' : '↓')}</button></th>
                  <th scope="col"><span className="sr-only">Ações</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => {
                  const credit = isCredit(t.type);
                  const dim = t.status === 'CANCELED' || t.reversed;
                  return (
                    <tr key={t.id} className={dim ? 'is-archived' : undefined}>
                      <td className="c-date">{formatDate(t.competenceDate)}</td>
                      <td className="c-desc">
                        <div className="cell-main">{t.description}</div>
                        <div className="cell-flags">
                          {t.type.startsWith('TRANSFER') && <span className="chip"><ArrowLeftRight size={12} aria-hidden="true" /> Transferência</span>}
                          {t.reversed && <span className="chip"><Undo2 size={12} aria-hidden="true" /> Estornada</span>}
                          {t.reversalOfId && <span className="chip">Estorno</span>}
                          {t.sourceType && <span className="chip">Gerada pelo sistema</span>}
                          {t.overdue && <span className="chip chip-expense"><AlertTriangle size={12} aria-hidden="true" /> Atrasada</span>}
                        </div>
                      </td>
                      <td className="c-category">{t.categoryId ? lookups.categoryNames.get(t.categoryId) ?? '—' : 'Sem categoria'}</td>
                      <td className="c-account">{accountName(t.accountId)}</td>
                      <td className="c-method">{methodName(t.paymentMethodId)}</td>
                      <td className="c-status"><span className={`chip${t.status === 'SETTLED' ? ' chip-income' : ''}`}>{t.status === 'SETTLED' ? <CheckCircle2 size={12} aria-hidden="true" /> : t.status === 'CANCELED' ? <Ban size={12} aria-hidden="true" /> : <Clock size={12} aria-hidden="true" />} {statusText(t)}</span></td>
                      <td className={`num c-amount ${credit ? 'pos' : 'neg'}`}>
                        <span className="amt">{credit ? <ArrowDownLeft size={14} aria-hidden="true" /> : <ArrowUpRight size={14} aria-hidden="true" />}{credit ? '+' : '−'} {formatBRL(t.amount)}</span>
                      </td>
                      <td className="c-actions">
                        <div className="row-actions">
                          {canSettle(t) && <button type="button" className="btn btn-sm" aria-label={`Marcar como ${settledWord(t)}: ${t.description}`} onClick={() => setDialog({ kind: 'settle', tx: t })}><CheckCircle2 size={15} aria-hidden="true" /> Marcar como {settledWord(t)}</button>}
                          {menuActions(t).length > 0 && <button type="button" className="icon-btn" aria-haspopup="dialog" aria-label={`Mais ações de ${t.description}`} title="Mais ações" onClick={() => setDialog({ kind: 'actions', tx: t })}><MoreHorizontal size={18} aria-hidden="true" /></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <nav className="pager" aria-label="Paginação">
            <button className="btn btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</button>
            <span className="muted">Página {(list.data?.page ?? 0) + 1} de {Math.max(list.data?.totalPages ?? 1, 1)}</span>
            <button className="btn btn-sm" disabled={page + 1 >= (list.data?.totalPages ?? 1)} onClick={() => setPage(page + 1)}>Próxima</button>
          </nav>
        </div>
      )}

      <RecurringPanel />

      <Dialog open={dialog?.kind === 'form'} onClose={() => setDialog(null)} title={dialog?.kind === 'form' && dialog.tx ? 'Editar transação' : dialog?.kind === 'form' && dialog.template ? 'Repetir lançamento' : 'Nova transação'}>
        {dialog?.kind === 'form' && <TransactionForm initial={dialog.tx} template={dialog.template} defaultType={dialog.type} onSubmit={saveForm} onCancel={() => setDialog(null)} />}
      </Dialog>
      <Dialog open={dialog?.kind === 'transfer'} onClose={() => setDialog(null)} title="Transferir entre contas">
        {dialog?.kind === 'transfer' && <TransferForm onCancel={() => setDialog(null)} onSubmit={async (input) => { await m.transfer.mutateAsync(input); toast.success('Transferência realizada.'); setDialog(null); }} />}
      </Dialog>
      <Dialog open={dialog?.kind === 'actions'} onClose={() => setDialog(null)} title={selected?.description ?? ''}>
        {dialog?.kind === 'actions' && (
          <>
            <p className="muted">{formatDate(dialog.tx.competenceDate)} · {formatBRL(dialog.tx.amount)} · {statusText(dialog.tx)}</p>
            <div className="action-list">
              {menuActions(dialog.tx).map(({ kind, label, icon: Icon }) => (
                <button key={kind} type="button" className={kind === 'delete' ? 'btn neg' : 'btn'} onClick={() => setDialog(
                  kind === 'form' ? { kind: 'form', tx: dialog.tx } : kind === 'repeat' ? { kind: 'form', template: dialog.tx } : { kind, tx: dialog.tx },
                )}><Icon size={17} aria-hidden="true" /> {label}</button>
              ))}
            </div>
          </>
        )}
      </Dialog>
      <DateDialog open={dialog?.kind === 'settle'} title={`Marcar como ${selected ? settledWord(selected) : 'paga'}`} message={<>Informe quando <strong>{selected?.description}</strong> foi {selected ? settledWord(selected) : 'paga'}. O saldo da conta será atualizado.</>} dateLabel={selected?.type === 'INCOME' ? 'Data do recebimento' : 'Data do pagamento'} confirmLabel="Confirmar" busy={m.settle.isPending} onCancel={() => setDialog(null)} onConfirm={(date) => selected && void run(() => m.settle.mutateAsync({ id: selected.id, date }), `Marcada como ${settledWord(selected)}.`)} />
      <ConfirmDialog open={dialog?.kind === 'undo'} title="Desfazer pagamento?" message={<><strong>{selected?.description}</strong> ({formatBRL(selected?.amount ?? 0)}): {selected?.sourceType ? reopened[selected.sourceType] : 'a obrigação'} volta a ficar em aberto e o saldo da conta volta ao que era. O lançamento continua no histórico, marcado como estornado.</>} confirmLabel="Desfazer pagamento" busy={m.reverse.isPending} onCancel={() => setDialog(null)} onConfirm={() => selected && void run(() => m.reverse.mutateAsync({ id: selected.id, date: null }), 'Pagamento desfeito.')} />
      <DateDialog open={dialog?.kind === 'reverse'} title="Estornar transação" message={<>Será criada uma contrapartida que desfaz o efeito de <strong>{selected?.description}</strong> no saldo. O histórico é mantido e a operação não pode ser desfeita.</>} dateLabel="Data do estorno" confirmLabel="Estornar" min={selected?.settledDate ?? undefined} busy={m.reverse.isPending} onCancel={() => setDialog(null)} onConfirm={(date) => selected && void run(() => m.reverse.mutateAsync({ id: selected.id, date }), 'Transação estornada.')} />
      <ConfirmDialog open={dialog?.kind === 'cancel'} title="Cancelar transação?" message={<>A transação planejada <strong>{selected?.description}</strong> será marcada como cancelada.</>} confirmLabel="Cancelar transação" busy={m.cancel.isPending} onCancel={() => setDialog(null)} onConfirm={() => selected && void run(() => m.cancel.mutateAsync(selected.id), 'Transação cancelada.')} />
      <ConfirmDialog open={dialog?.kind === 'delete'} title="Excluir transação?" message={<>A transação <strong>{selected?.description}</strong> será excluída definitivamente.</>} confirmLabel="Excluir" destructive busy={m.remove.isPending} onCancel={() => setDialog(null)} onConfirm={() => selected && void run(() => m.remove.mutateAsync(selected.id), 'Transação excluída.')} />
    </>
  );
}
