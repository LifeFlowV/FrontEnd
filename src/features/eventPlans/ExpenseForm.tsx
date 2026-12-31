import { useState } from 'react';
import { Field, SelectField } from '../../components/Field';
import { useAccounts, useCardPurchases, useCards } from '../../hooks/useResources';
import type { CardPurchaseLinkInput, CostItem, ExpenseInput } from '../../types/eventPlan';
import { formatBRL, formatDate, formatDecimal, parseBRL, todayISO } from '../../utils/format';
import { errorMessage } from '../../utils/forms';
import { describeInstallments } from '../../utils/installments';

type Mode = 'paid' | 'planned' | 'card';

/** Transforma um item estimado em despesa paga, conta a pagar ou compra no cartão. */
export function ExpenseForm({ item, onSubmit, onCard, onCancel }: {
  item: CostItem; onSubmit: (input: ExpenseInput) => Promise<void>; onCard: (input: CardPurchaseLinkInput) => Promise<void>; onCancel: () => void;
}) {
  const accounts = useAccounts(false);
  const cards = useCards();
  const [mode, setMode] = useState<Mode>('paid');
  const [accountId, setAccountId] = useState('');
  const [cardId, setCardId] = useState('');
  const [purchaseId, setPurchaseId] = useState('');
  const [installments, setInstallments] = useState('1');
  const [amount, setAmount] = useState(formatDecimal(item.amount));
  const [date, setDate] = useState(todayISO());
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const list = accounts.data ?? [];
  const cardList = cards.data ?? [];
  const chosen = accountId || list[0]?.id || '';
  const chosenCard = cardId || cardList[0]?.id || '';
  const purchases = useCardPurchases(mode === 'card' && chosenCard ? chosenCard : null);
  const paid = mode === 'paid';

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError(undefined);
    try { await fn(); }
    catch (e) { setError(errorMessage(e)); setBusy(false); }
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (mode === 'card') {
      if (!chosenCard) return setError('Cadastre um cartão em Finanças antes de usar esta opção.');
      if (purchaseId) return run(() => onCard({ purchaseId }));
    }
    const value = parseBRL(amount);
    if (mode !== 'card' && !chosen) return setError('Adicione uma conta ou carteira antes de registrar a despesa.');
    if (value === null || value <= 0) return setError('Informe um valor válido, por exemplo 120,00.');
    if (!date) return setError('Informe a data.');
    if (mode === 'card') {
      const parts = Number(installments);
      if (!Number.isInteger(parts) || parts < 1 || parts > 120) return setError('Informe de 1 a 120 parcelas.');
      return run(() => onCard({ cardId: chosenCard, amount: value, installments: parts, date }));
    }
    return run(() => onSubmit({ accountId: chosen, amount: value, date, paid }));
  };

  const option = (value: Mode, label: string) => (
    <label><input type="radio" name="mode" checked={mode === value} onChange={() => { setMode(value); setError(undefined); }} /><span>{label}</span></label>
  );

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      {error && <p className="form-error" role="alert">{error}</p>}
      <fieldset className="segmented"><legend>Situação</legend>
        {option('paid', 'Já paguei')}
        {option('planned', 'Vou pagar')}
        {option('card', 'No cartão')}
      </fieldset>
      {mode === 'card' ? (
        <>
          <SelectField label="Cartão" value={chosenCard} onChange={(e) => { setCardId(e.target.value); setPurchaseId(''); }}
            options={cardList.length ? cardList.map((c) => ({ value: c.id, label: c.name })) : [{ value: '', label: 'Nenhum cartão cadastrado' }]} />
          <SelectField label="Compra" value={purchaseId} onChange={(e) => setPurchaseId(e.target.value)}
            options={[{ value: '', label: 'Lançar uma compra nova' }, ...(purchases.data ?? []).map((p) => ({
              value: p.id, label: `Já lançada: ${p.description} · ${formatBRL(p.totalAmount)} em ${formatDate(p.purchaseDate)}` }))]} />
        </>
      ) : (
        <SelectField label="Conta" value={chosen} onChange={(e) => setAccountId(e.target.value)} options={list.map((a) => ({ value: a.id, label: a.name }))} />
      )}
      {!(mode === 'card' && purchaseId) && (
        <div className="form-row">
          <Field label={mode === 'card' ? 'Valor total (R$)' : 'Valor (R$)'} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
          {mode === 'card' && <Field label="Parcelas" inputMode="numeric" value={installments} onChange={(e) => setInstallments(e.target.value)}
            hint={describeInstallments(parseBRL(amount), Number(installments))} />}
          <Field label={mode === 'card' ? 'Data da compra' : paid ? 'Data do pagamento' : 'Vencimento'} type="date" value={date}
            max={paid ? todayISO() : undefined} onChange={(e) => setDate(e.target.value)} />
        </div>
      )}
      <p className="muted small">{mode === 'card'
        ? 'A compra aparece em Cartões. O valor continua no "falta guardar" até a fatura ser paga.'
        : 'A despesa aparece em Transações.'}</p>
      <div className="dialog-actions">
        <button type="button" className="btn" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : purchaseId && mode === 'card' ? 'Vincular compra' : 'Registrar despesa'}</button>
      </div>
    </form>
  );
}
