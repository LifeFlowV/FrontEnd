import { useId, useState } from 'react';
import { Field, SelectField } from '../../components/Field';
import { categoryOptions } from '../../hooks/useLookups';
import { useCategoryTree } from '../../hooks/useResources';
import type { CostItem, CostItemInput } from '../../types/eventPlan';
import { formatDecimal, parseBRL } from '../../utils/format';
import { errorMessage } from '../../utils/forms';

export function CostItemForm({ initial, groups, onSubmit, onCancel }: {
  initial?: CostItem; groups: string[]; onSubmit: (input: CostItemInput) => Promise<void>; onCancel?: () => void;
}) {
  const categories = useCategoryTree(false);
  const [description, setDescription] = useState(initial?.description ?? '');
  const [amount, setAmount] = useState(initial ? formatDecimal(initial.amount) : '');
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? '');
  const [optionGroup, setOptionGroup] = useState(initial?.optionGroup ?? '');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const listId = useId();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = parseBRL(amount);
    if (!description.trim()) return setError('Informe a descrição.');
    if (value === null || value <= 0) return setError('Informe um valor válido, por exemplo 120,00.');
    setBusy(true); setError(undefined);
    try {
      await onSubmit({ description: description.trim(), amount: value, categoryId: categoryId || null, optionGroup: optionGroup.trim() || null });
      if (!initial) { setDescription(''); setAmount(''); }
    } catch (e) { setError(errorMessage(e)); }
    setBusy(false);
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="form-row">
        <Field label="O que você vai gastar" placeholder="Ex.: Alimentação" maxLength={120} value={description} onChange={(e) => setDescription(e.target.value)} />
        <Field label="Valor estimado (R$)" inputMode="decimal" placeholder="Ex.: 120,00" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </div>
      <div className="form-row">
        <SelectField label="Categoria (opcional)" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}
          options={[{ value: '', label: 'Sem categoria' }, ...categoryOptions(categories.data ?? [], 'EXPENSE')]} />
        <Field label="Grupo de alternativas (opcional)" placeholder="Ex.: Transporte" maxLength={60} list={listId} value={optionGroup}
          onChange={(e) => setOptionGroup(e.target.value)} hint="No mesmo grupo (ônibus ou aplicativo), só o escolhido é somado." />
      </div>
      <datalist id={listId}>{groups.map((g) => <option key={g} value={g} />)}</datalist>
      <div className="dialog-actions">
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancelar</button>}
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Salvando…' : initial ? 'Salvar item' : 'Adicionar item'}</button>
      </div>
    </form>
  );
}
