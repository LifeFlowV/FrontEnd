import { useMutation, useQuery } from '@tanstack/react-query';
import { Undo2 } from 'lucide-react';
import { useState } from 'react';
import { ConfirmDialog } from '../../components/Dialog';
import { useInvalidateFinance } from '../../hooks/useResources';
import { useToast } from '../../hooks/useToast';
import { statementService } from '../../services/statementService';
import type { ImportSummary } from '../../types/statement';
import { errorMessage } from '../../utils/forms';
import { formatBRL, formatDate, plural } from '../../utils/format';
import { undoText } from '../../utils/statementReview';

/** Últimas importações, para desfazer um envio errado (arquivo ou conta trocados). */
export function RecentImports({ onUndone }: { onUndone: () => void }) {
  const toast = useToast();
  const invalidate = useInvalidateFinance();
  const recent = useQuery({ queryKey: ['imports'], queryFn: statementService.recent });
  const [selected, setSelected] = useState<ImportSummary>();

  const undo = useMutation({
    mutationFn: (id: string) => statementService.undo(id),
    onSuccess: async (done) => {
      toast.success(`Importação desfeita: ${undoText(done.removed, done.reopened)}.`);
      onUndone();
      await Promise.all([invalidate(), recent.refetch()]);
    },
    onError: (e) => toast.error(errorMessage(e)),
    onSettled: () => setSelected(undefined),
  });

  if (!recent.data?.length) return null;

  return (
    <section className="card">
      <div className="card-head"><h2>Importações recentes</h2></div>
      <ul className="import-history">
        {recent.data.map((item) => (
          <li key={item.id}>
            <div>
              <strong>{item.accountName}</strong>
              <div className="small muted">
                {formatDate(item.createdAt)} · {plural(item.created + item.settled, 'lançamento', 'lançamentos')}
                {item.changed.length > 0 && ` · ${plural(item.changed.length, 'alterado depois', 'alterados depois')}`}
              </div>
            </div>
            <button type="button" className="btn btn-sm" disabled={item.toRemove + item.toReopen === 0 || undo.isPending}
              aria-label={`Desfazer a importação de ${formatDate(item.createdAt)} em ${item.accountName}`} onClick={() => setSelected(item)}>
              <Undo2 size={15} aria-hidden="true" /> Desfazer
            </button>
          </li>
        ))}
      </ul>
      <ConfirmDialog open={!!selected} title="Desfazer esta importação?" confirmLabel="Desfazer importação" destructive busy={undo.isPending}
        onCancel={() => setSelected(undefined)} onConfirm={() => selected && undo.mutate(selected.id)}
        message={selected && (
          <>
            <p>Em <strong>{selected.accountName}</strong>: {undoText(selected.toRemove, selected.toReopen)}. O saldo da conta é recalculado e nada é apagado: os lançamentos ficam no histórico como estornados.</p>
            {selected.settled > selected.toReopen && <p className="small">Pagamento de conta recorrente feito pela importação é estornado, e a conta volta a ficar em aberto.</p>}
            {selected.changed.length > 0 && (
              <>
                <p>Foram alterados depois da importação e <strong>ficam como estão</strong>:</p>
                <ul>
                  {selected.changed.slice(0, 5).map((c, i) => <li key={i}>{c.description}, {formatBRL(c.amount)}, {formatDate(c.date)}</li>)}
                  {selected.changed.length > 5 && <li>e mais {selected.changed.length - 5}</li>}
                </ul>
              </>
            )}
          </>
        )} />
    </section>
  );
}
