import { useState } from 'react';
import { Field } from '../../components/Field';
import { ApiError } from '../../services/api';
import type { Goal, GoalInput } from '../../types/goal';
import { formatDecimal, parseBRL, todayISO } from '../../utils/format';
import { errorMessage } from '../../utils/forms';

export function GoalForm({ initial, onSubmit, onCancel }: { initial?: Goal; onSubmit: (input: GoalInput) => Promise<void>; onCancel: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [amount, setAmount] = useState(initial ? formatDecimal(initial.targetAmount) : '');
  const [date, setDate] = useState(initial?.targetDate ?? '');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseBRL(amount);
    if (!name.trim()) return setError('Dê um nome para a meta.');
    if (value === null || value <= 0) return setError('Informe um valor válido, por exemplo 3.000,00.');
    setBusy(true); setError(undefined);
    try {
      await onSubmit({ name: name.trim(), targetAmount: value, targetDate: date || null });
    } catch (e) {
      // O erro por campo (ex.: prazo no passado) diz mais que a mensagem geral.
      setError((e instanceof ApiError && Object.values(e.fieldErrors ?? {})[0]) || errorMessage(e));
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      {error && <p className="form-error" role="alert">{error}</p>}
      <Field label="O que você quer juntar" placeholder="Ex.: Viagem de férias" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      <div className="form-row">
        <Field label="Valor da meta (R$)" inputMode="decimal" placeholder="Ex.: 3.000,00" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <Field label="Até quando (opcional)" type="date" min={initial ? undefined : todayISO()} value={date} onChange={(e) => setDate(e.target.value)}
          hint="Com prazo, a meta aparece no Calendário." />
      </div>
      <div className="dialog-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : initial ? 'Salvar meta' : 'Criar meta'}</button>
      </div>
    </form>
  );
}

/** Guardar ou retirar dinheiro de uma meta. */
export function GoalEntryForm({ goal, withdraw, onSubmit, onCancel }: {
  goal: Goal; withdraw: boolean; onSubmit: (amount: number, note: string | null) => Promise<void>; onCancel: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseBRL(amount);
    if (value === null || value <= 0) return setError('Informe um valor válido, por exemplo 100,00.');
    setBusy(true); setError(undefined);
    try {
      await onSubmit(withdraw ? -value : value, note.trim() || null);
    } catch (e) { setError(errorMessage(e)); setBusy(false); }
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      {error && <p className="form-error" role="alert">{error}</p>}
      <p className="muted">{withdraw ? 'O valor volta a contar como disponível.' : 'O saldo das contas não muda: o valor só deixa de contar como disponível.'}</p>
      <div className="form-row">
        <Field label="Valor (R$)" inputMode="decimal" placeholder="Ex.: 100,00" value={amount} onChange={(e) => setAmount(e.target.value)}
          hint={withdraw ? `Guardado: R$ ${formatDecimal(goal.saved)}` : goal.perMonth !== null ? `Para chegar no prazo: R$ ${formatDecimal(goal.perMonth)} por mês` : undefined} />
        <Field label="Anotação (opcional)" maxLength={120} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="dialog-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : withdraw ? 'Retirar' : 'Guardar'}</button>
      </div>
    </form>
  );
}
