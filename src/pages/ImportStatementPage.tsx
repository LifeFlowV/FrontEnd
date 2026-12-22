import { ArrowLeft, CheckCircle2, FileUp } from 'lucide-react';
import { useState, type ChangeEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { SelectField } from '../components/Field';
import { EmptyState, InlineLoading } from '../components/ScreenMessage';
import { RecentImports } from '../features/statement/RecentImports';
import { categoryOptions, useLookups } from '../hooks/useLookups';
import { useInvalidateFinance } from '../hooks/useResources';
import { statementService } from '../services/statementService';
import type { ImportResult, StatementLine, StatementPreview } from '../types/statement';
import { errorMessage } from '../utils/forms';
import { formatBRL, formatDate, plural } from '../utils/format';
import { decodeStatement, MAX_BYTES, parseStatement, StatementError } from '../utils/statement';
import { choiceOptions, defaultChoice, invert, isBlocked, statusText, toEntries, type Choice, type Choices } from '../utils/statementReview';

export function ImportStatementPage() {
  const lookups = useLookups();
  const invalidate = useInvalidateFinance();
  const queryClient = useQueryClient();
  const [accountId, setAccountId] = useState('');
  const [fileName, setFileName] = useState('');
  const [lines, setLines] = useState<StatementLine[]>([]);
  const [preview, setPreview] = useState<StatementPreview>();
  const [choices, setChoices] = useState<Choices>({});
  const [busy, setBusy] = useState<'reading' | 'saving'>();
  const [error, setError] = useState<string>();
  const [result, setResult] = useState<ImportResult & { from: string; to: string }>();

  const account = accountId || lookups.accounts[0]?.id || '';
  const accountName = lookups.accounts.find((a) => a.id === account)?.name ?? '';

  /** Confere as linhas com o que já existe na conta. Nada é gravado aqui. */
  const check = async (targetAccount: string, next: StatementLine[]) => {
    setBusy('reading');
    setError(undefined);
    setLines(next);
    setPreview(undefined);
    try {
      const data = await statementService.preview(targetAccount, next);
      setChoices(Object.fromEntries(data.lines.map((p, i) => [p.ref, defaultChoice(p, next[i])])));
      setPreview(data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(undefined);
    }
  };

  const pickFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    input.value = ''; // permite escolher o mesmo arquivo de novo
    setResult(undefined);
    setFileName(file.name);
    setLines([]);
    setPreview(undefined);
    try {
      if (file.size > MAX_BYTES) throw new StatementError('O arquivo é grande demais (máximo de 3 MB). Exporte um período menor.');
      const parsed = parseStatement(decodeStatement(await file.arrayBuffer()));
      await check(account, parsed.lines);
    } catch (e) {
      setError(e instanceof StatementError ? e.message : 'Não foi possível ler o arquivo.');
    }
  };

  const reset = () => { setLines([]); setPreview(undefined); setError(undefined); setFileName(''); };
  const setChoice = (ref: string, patch: Partial<Choice>) => setChoices((all) => ({ ...all, [ref]: { ...all[ref], ...patch } }));

  const entries = preview ? toEntries(lines, preview, choices) : [];
  const incoming = entries.reduce((sum, e) => sum + Math.max(e.line.amount, 0), 0);
  const outgoing = entries.reduce((sum, e) => sum - Math.min(e.line.amount, 0), 0);
  const counts = (statuses: string[]) => preview?.lines.filter((p) => statuses.includes(p.status)).length ?? 0;

  const save = async () => {
    setBusy('saving');
    setError(undefined);
    try {
      const done = await statementService.importEntries(account, entries);
      const dates = entries.map((e) => e.line.date).sort();
      setResult({ ...done, from: dates[0], to: dates[dates.length - 1] });
      reset();
      await Promise.all([invalidate(), queryClient.invalidateQueries({ queryKey: ['imports'] })]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <>
      <header className="page-header">
        <Link to="/financas/transacoes" className="back-link"><ArrowLeft size={15} aria-hidden="true" /> Transações</Link>
        <h1>Importar extrato</h1>
        <p className="muted">Baixe o extrato no site ou no app do seu banco, em OFX (melhor) ou CSV, e escolha o arquivo. Nada é gravado antes de você conferir.</p>
      </header>

      {result && (
        <div className="card import-done" role="status">
          <CheckCircle2 size={22} aria-hidden="true" />
          <div>
            <strong>Extrato importado.</strong>
            <p className="muted">
              {[
                (result.created > 0 || result.settled === 0) && plural(result.created, 'lançamento criado', 'lançamentos criados'),
                result.settled > 0 && plural(result.settled, 'conta prevista dada como paga', 'contas previstas dadas como pagas'),
              ].filter(Boolean).join(' e ')}
              {result.skipped > 0 && `. ${plural(result.skipped, 'linha já estava importada', 'linhas já estavam importadas')}`}.
            </p>
            {result.from && <Link to={`/financas/transacoes?from=${result.from}&to=${result.to}`}>Ver os lançamentos</Link>}
          </div>
        </div>
      )}

      {lookups.isLoading ? (
        <InlineLoading label="Carregando contas…" />
      ) : lookups.accounts.length === 0 ? (
        <div className="card">
          <EmptyState icon={<FileUp size={22} />} title="Cadastre uma conta primeiro">
            <p className="muted">O extrato é importado para uma conta sua.</p>
            <Link className="btn btn-primary" to="/financas/contas">Ir para Contas</Link>
          </EmptyState>
        </div>
      ) : (
        <div className="card import-pick">
          <SelectField label="Conta deste extrato" value={account} disabled={!!busy}
            onChange={(e) => { setAccountId(e.target.value); setResult(undefined); if (lines.length) void check(e.target.value, lines); }}
            options={lookups.accounts.map((a) => ({ value: a.id, label: a.name }))} />
          <label className={`btn${preview ? '' : ' btn-primary'} file-btn`}>
            <FileUp size={17} aria-hidden="true" /> {preview ? 'Escolher outro arquivo' : 'Escolher arquivo'}
            <input type="file" className="sr-only" accept=".ofx,.csv,.txt,text/csv" disabled={!!busy} onChange={(e) => void pickFile(e)} />
          </label>
          {fileName && <span className="muted small import-file">{fileName}</span>}
        </div>
      )}

      {error && <div className="inline-state inline-error" role="alert"><span>{error}</span></div>}
      {busy === 'reading' && <InlineLoading label="Conferindo o extrato…" />}

      {preview && (
        <>
          <section className="card import-summary" aria-label="Resumo do arquivo">
            <p>
              <strong>{plural(lines.length, 'linha', 'linhas')} no arquivo:</strong> {counts(['NEW'])} novas
              {counts(['PLANNED', 'RECURRING']) > 0 && `, ${plural(counts(['PLANNED', 'RECURRING']), 'conta prevista', 'contas previstas')}`}
              {counts(['REGISTERED', 'IMPORTED']) > 0 && `, ${counts(['REGISTERED', 'IMPORTED'])} já no app`}
              {counts(['INVOICE', 'DEBT']) > 0 && `, ${counts(['INVOICE', 'DEBT'])} de fatura ou dívida`}
              {counts(['BEFORE_OPENING']) > 0 && `, ${counts(['BEFORE_OPENING'])} antes do saldo inicial`}
              {counts(['FUTURE']) > 0 && `, ${counts(['FUTURE'])} com data futura`}.
            </p>
            {counts(['BEFORE_OPENING']) > 0 && <p className="muted small">O saldo inicial da conta é de {formatDate(preview.openingDate)}. O que veio antes já está dentro dele.</p>}
            <button type="button" className="btn btn-sm" disabled={!!busy} onClick={() => void check(account, invert(lines))}>Entradas e saídas estão trocadas? Inverter</button>
          </section>

          <div className="card table-card">
            <div className="table-scroll" tabIndex={0} role="region" aria-label="Linhas do extrato">
              <table className="table table-stack import-table">
                <caption className="sr-only">Linhas do extrato</caption>
                <thead>
                  <tr>
                    <th scope="col">Data</th><th scope="col">Descrição</th><th scope="col">Categoria</th>
                    <th scope="col">O que fazer</th><th scope="col" className="num">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((line, i) => {
                    const info = preview.lines[i];
                    const choice = choices[line.ref];
                    const blocked = isBlocked(info.status);
                    const creating = choice?.action === 'CREATE';
                    const type = line.amount < 0 ? 'EXPENSE' : 'INCOME';
                    const note = statusText(info);
                    return (
                      <tr key={line.ref} className={blocked || choice?.action === 'SKIP' ? 'is-skipped' : undefined}>
                        <td className="c-date">{formatDate(line.date)}</td>
                        <td className="c-desc">
                          {creating ? (
                            <input className="cell-input" aria-label={`Descrição da linha ${i + 1}`} maxLength={120} value={choice.description} onChange={(e) => setChoice(line.ref, { description: e.target.value })} />
                          ) : <div className="cell-main">{line.description}</div>}
                          {note && <div className="small muted">{note}</div>}
                        </td>
                        <td className="c-category">
                          {creating && (
                            <select className="cell-input" aria-label={`Categoria da linha ${i + 1}`} value={choice.categoryId} onChange={(e) => setChoice(line.ref, { categoryId: e.target.value })}>
                              <option value="">Sem categoria</option>
                              {categoryOptions(lookups.categoryTree, type).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          )}
                        </td>
                        <td className="c-status">
                          {!blocked && choice && (
                            <select className="cell-input" aria-label={`O que fazer com a linha ${i + 1}`} value={choice.action} onChange={(e) => setChoice(line.ref, { action: e.target.value as Choice['action'] })}>
                              {choiceOptions(info.status).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                            </select>
                          )}
                        </td>
                        <td className={`num c-amount ${line.amount < 0 ? 'neg' : 'pos'}`}>{line.amount < 0 ? '−' : '+'} {formatBRL(Math.abs(line.amount))}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card import-confirm">
            <p>{entries.length === 0 ? 'Nada marcado para importar.' : <>Entradas <strong className="pos">{formatBRL(incoming)}</strong> · Saídas <strong className="neg">{formatBRL(outgoing)}</strong></>}</p>
            <button type="button" className="btn btn-primary" disabled={entries.length === 0 || !!busy} onClick={() => void save()}>
              {busy === 'saving' ? 'Importando…' : entries.length > 0 && entries.every((e) => e.action !== 'CREATE') ? `Dar baixa em ${plural(entries.length, 'conta', 'contas')}` : `Importar ${plural(entries.length, 'lançamento', 'lançamentos')} em ${accountName}`}
            </button>
          </div>
        </>
      )}

      {!preview && !busy && <RecentImports onUndone={() => setResult(undefined)} />}
    </>
  );
}
