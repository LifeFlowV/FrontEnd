import { useState } from 'react';
import { Field, SelectField } from '../../components/Field';
import { useAccounts } from '../../hooks/useResources';
import type { CostItem, ExpenseInput } from '../../types/eventPlan';
import { formatDecimal, parseBRL, todayISO } from '../../utils/format';
import { errorMessage } from '../../utils/forms';

/** Transforma um item estimado em despesa paga ou em conta a pagar. */
export function ExpenseForm({ item, onSubmit, onCancel }: { item: CostItem; onSubmit: (input: ExpenseInput) => Promise<void>; onCancel: () => void }) {
  const accounts = useAccounts(false);
  const [accountId, setAccountId] = useState('');
  const [amount, setAmount] = useState(formatDecimal(item.amount));
  const [date, setDate] = useState(todayISO());
  const [paid, setPaid] = useState(true);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const list = accounts.data ?? [];
  const chosen = accountId || list[0]?.id || '';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseBRL(amount);
    if (!chosen) return setError('Cadastre uma conta antes de registrar a despesa.');
    if (value === null || value <= 0) return setError('Informe um valor válido, por exemplo 120,00.');
    if (!date) return setError('Informe a data.');
    setBusy(true); setError(undefined);
    try { await onSubmit({ accountId: chosen, amount: value, date, paid }); }
    catch (e) { setError(errorMessage(e)); setBusy(false); }
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      {error && <p className="form-error" role="alert">{error}</p>}
      <fieldset className="segmented"><legend>Situação</legend>
        <label><input type="radio" name="paid" checked={paid} onChange={() => setPaid(true)} /><span>Já paguei</span></label>
        <label><input type="radio" name="paid" checked={!paid} onChange={() => setPaid(false)} /><span>Vou pagar</span></label>
      </fieldset>
      <SelectField label="Conta" value={chosen} onChange={(e) => setAccountId(e.target.value)} options={list.map((a) => ({ value: a.id, label: a.name }))} />
      <div className="form-row">
        <Field label="Valor (R$)" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Field label={paid ? 'Data do pagamento' : 'Vencimento'} type="date" value={date} max={paid ? todayISO() : undefined} onChange={(e) => setDate(e.target.value)} />
      </div>
      <p className="muted small">A despesa aparece em Transações. Compras no cartão continuam sendo lançadas em Cartões.</p>
      <div className="dialog-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : 'Registrar despesa'}</button>
      </div>
    </form>
  );
}
