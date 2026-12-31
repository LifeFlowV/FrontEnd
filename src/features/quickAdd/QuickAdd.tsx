import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CalendarDays, ListChecks, ShoppingBag, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Dialog } from '../../components/Dialog';
import { InlineError, InlineLoading } from '../../components/ScreenMessage';
import { useLookups } from '../../hooks/useLookups';
import { useAgendaMutations, useCardMutations, useCards, useTransactionMutations } from '../../hooks/useResources';
import { useToast } from '../../hooks/useToast';
import { EventForm, TaskForm } from '../agenda/AgendaForms';
import { PurchaseForm } from '../cards/CardForms';
import { TransactionForm } from '../transactions/TransactionForm';
import { TransferForm } from '../transactions/TransferForm';

type Kind = 'expense' | 'income' | 'transfer' | 'purchase' | 'task' | 'event';

const OPTIONS: { kind: Kind; label: string; icon: LucideIcon; title: string }[] = [
  { kind: 'expense', label: 'Despesa', icon: ArrowUpRight, title: 'Nova despesa' },
  { kind: 'income', label: 'Receita', icon: ArrowDownLeft, title: 'Nova receita' },
  { kind: 'transfer', label: 'Transferência', icon: ArrowLeftRight, title: 'Transferir entre contas' },
  { kind: 'purchase', label: 'Compra no cartão', icon: ShoppingBag, title: 'Nova compra no cartão' },
  { kind: 'task', label: 'Tarefa', icon: ListChecks, title: 'Nova tarefa' },
  { kind: 'event', label: 'Evento', icon: CalendarDays, title: 'Novo evento' },
];

/** Botão "Novo": lança qualquer coisa sem sair da tela em que a pessoa está. */
export function QuickAdd({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [kind, setKind] = useState<Kind | null>(null);
  const close = () => { setKind(null); onClose(); };
  const option = OPTIONS.find((o) => o.kind === kind);

  return (
    <Dialog open={open} onClose={close} title={option?.title ?? 'O que você quer registrar?'}>
      {kind === null ? (
        <div className="quick-grid">
          {OPTIONS.map(({ kind: k, label, icon: Icon }) => (
            <button key={k} type="button" className={`quick-option quick-${k}`} onClick={() => setKind(k)}>
              <span aria-hidden="true"><Icon size={22} /></span>
              {label}
            </button>
          ))}
        </div>
      ) : (
        <QuickForm kind={kind} done={close} back={() => setKind(null)} />
      )}
    </Dialog>
  );
}

function QuickForm({ kind, done, back }: { kind: Kind; done: () => void; back: () => void }) {
  const lookups = useLookups();
  const cards = useCards();
  const tx = useTransactionMutations();
  const card = useCardMutations();
  const agenda = useAgendaMutations();
  const toast = useToast();
  const saved = (message: string) => { toast.success(message); done(); };

  // Os formulários escolhem a conta padrão na montagem: só abrem depois de os dados chegarem.
  if (lookups.isLoading || (kind === 'purchase' && cards.isLoading)) return <InlineLoading label="Carregando…" />;
  if (lookups.isError || (kind === 'purchase' && cards.isError)) return <InlineError message="Não foi possível carregar seus dados." onRetry={back} />;

  switch (kind) {
    case 'expense':
    case 'income':
      if (lookups.accounts.length === 0) return <NeedsAccount done={done} />;
      return <TransactionForm defaultType={kind === 'income' ? 'INCOME' : 'EXPENSE'} onCancel={back}
        onSubmit={async (input) => { await tx.create.mutateAsync(input); saved('Transação registrada.'); }} />;
    case 'transfer':
      return <TransferForm onCancel={back} onSubmit={async (input) => { await tx.transfer.mutateAsync(input); saved('Transferência realizada.'); }} />;
    case 'purchase':
      if (!cards.data?.length) {
        return <p className="muted">Cadastre um cartão antes de lançar compras. <Link to="/financas/cartoes" onClick={done}>Ir para Cartões</Link></p>;
      }
      return <PurchaseForm cards={cards.data} onCancel={back}
        onSubmit={async (input) => { await card.createPurchase.mutateAsync(input); saved('Compra registrada.'); }} />;
    case 'task':
      return <TaskForm parentTaskId={null} onCancel={back} onSubmit={async (input) => { await agenda.createTask.mutateAsync(input); saved('Tarefa criada.'); }} />;
    case 'event':
      return <EventForm onCancel={back} onSubmit={async (input) => {
        const created = await agenda.createEvent.mutateAsync(input);
        saved(created.hasConflict ? 'Evento criado. Atenção: há outro compromisso no mesmo horário.' : 'Evento criado.');
      }} />;
  }
}

function NeedsAccount({ done }: { done: () => void }) {
  return <p className="muted">Adicione uma conta ou carteira antes de lançar movimentações. <Link to="/financas/contas" onClick={done}>Adicionar conta ou carteira</Link></p>;
}
