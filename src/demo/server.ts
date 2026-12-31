/**
 * Servidor de mentira do modo demonstração (VITE_DEMO=true): responde às mesmas rotas do backend usando dados
 * fictícios guardados no aparelho. Não substitui o backend: as regras aqui são simplificadas.
 */
import { ApiError } from '../services/api';
import { addDays, addMonths, daysBetween, monthOf, occurrences, parse, iso, today, type Rule } from './dates';
import {
  defaultCategories, discard, invoiceDates, load, money, newId, save, splitCents,
  type AgendaEvent, type Card, type CostItem, type Db, type Debt, type DebtInstallment, type DemoImport, type Goal, type Purchase, type Recurring, type Task, type Tx,
} from './store';

type Body = Record<string, any>;
type Query = URLSearchParams;
type Handler = (ctx: { db: Db; p: string[]; q: Query; body: Body }) => unknown;

const routes: [string, RegExp, Handler][] = [];
function on(method: string, pattern: string, handler: Handler) {
  routes.push([method, new RegExp(`^${pattern.replace(/:\w+/g, '([^/]+)')}$`), handler]);
}

const fail = (message: string, field?: string, status = 400): never => {
  throw new ApiError(status, message, field ? { [field]: message } : undefined);
};
const find = <T extends { id: string }>(list: T[], id: string): T => list.find((x) => x.id === id) ?? fail('Registro não encontrado.', undefined, 404);
const drop = <T extends { id: string }>(list: T[], id: string) => {
  const index = list.findIndex((x) => x.id === id);
  if (index >= 0) list.splice(index, 1);
};
const sum = <T>(list: T[], value: (x: T) => number) => money(list.reduce((acc, x) => acc + value(x), 0));
const flag = (q: Query, name: string) => q.get(name) === 'true';

// ---------- sessão ----------

const user = (db: Db) => ({ id: 'demo', email: db.userEmail, name: db.userName, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
on('GET', '/auth/me', ({ db }) => (db.signedIn ? user(db) : fail('Não autenticado.', undefined, 401)));
on('POST', '/auth/login', ({ db }) => { db.signedIn = true; return user(db); });
on('POST', '/auth/register', ({ db, body }) => { db.signedIn = true; db.userName = body.name; db.userEmail = body.email; return user(db); });
on('POST', '/auth/logout', ({ db }) => { db.signedIn = false; });
on('POST', '/auth/logout-all', ({ db }) => { db.signedIn = false; });
on('POST', '/auth/password', () => fail('No modo demonstração não há senha para trocar.', 'currentPassword'));
on('POST', '/auth/password/forgot', () => fail('O envio de e-mail não está disponível no modo demonstração.', undefined, 503));
on('POST', '/auth/register/confirm', () => fail('Este link não vale no modo demonstração.', undefined, 422));
on('POST', '/auth/password/reset', () => fail('Este link não vale no modo demonstração.', undefined, 422));

on('GET', '/user-data/export', ({ db }) => {
  const { signedIn, userName, userEmail, ...data } = db;
  return { format: 1, exportedAt: new Date().toISOString(), user: user(db), data };
});
on('POST', '/user-data/delete', () => fail('No modo demonstração não há conta para excluir.', 'password'));

on('POST', '/feedback', () => fail('No modo demonstração a opinião não é enviada.', undefined, 503));

// Google Agenda precisa do servidor de verdade: no modo demonstração a tela nem aparece.
on('GET', '/google/status', () => ({ available: false, connected: false, email: null, lastSyncAt: null, needsReconnect: false, error: null }));

on('GET', '/actuator/health', () => ({ status: 'UP' }));

// ---------- contas ----------

const signed = (t: Tx) => (t.type === 'INCOME' || t.type === 'TRANSFER_IN' ? t.amount : -t.amount);

function accountView(db: Db, a: Db['accounts'][number]) {
  const own = db.transactions.filter((t) => t.accountId === a.id);
  const currentBalance = money(a.openingBalance + sum(own.filter((t) => t.status === 'SETTLED'), signed));
  return { ...a, currentBalance, projectedBalance: money(currentBalance + sum(own.filter((t) => t.status === 'PLANNED'), signed)) };
}
const balance = (db: Db) => sum(db.accounts.filter((a) => !a.archived), (a) => accountView(db, a).currentBalance);

on('GET', '/accounts', ({ db, q }) => db.accounts.filter((a) => flag(q, 'includeArchived') || !a.archived).map((a) => accountView(db, a)));
on('POST', '/accounts', ({ db, body }) => {
  const a = { ...(body as any), id: newId(), archived: false };
  db.accounts.push(a);
  return accountView(db, a);
});
on('PUT', '/accounts/:id', ({ db, p, body }) => {
  const account = find(db.accounts, p[0]);
  const date = body.openingDate as string;
  if (date > account.openingDate && db.transactions.some((t) => t.accountId === account.id && t.status === 'SETTLED' && !t.reversed && !t.reversalOfId && t.settledDate! >= account.openingDate && t.settledDate! < date)) {
    fail('Há lançamentos pagos antes dessa data, que sairiam do saldo. Escolha uma data até o primeiro deles.', 'openingDate', 422);
  }
  return accountView(db, Object.assign(account, body));
});
on('POST', '/accounts/:id/archive', ({ db, p }) => accountView(db, Object.assign(find(db.accounts, p[0]), { archived: true })));
on('POST', '/accounts/:id/unarchive', ({ db, p }) => accountView(db, Object.assign(find(db.accounts, p[0]), { archived: false })));

// ---------- categorias, etiquetas e formas de pagamento ----------

on('GET', '/categories', ({ db, q }) => {
  const list = db.categories.filter((c) => flag(q, 'includeInactive') || c.active);
  return list.filter((c) => !c.parentId).map((c) => ({ ...c, children: list.filter((k) => k.parentId === c.id).map((k) => ({ ...k, children: [] })) }));
});
on('POST', '/categories', ({ db, body }) => {
  const parent = body.parentId ? find(db.categories, body.parentId) : null;
  const c = { id: newId(), name: body.name, description: body.description ?? null, type: parent?.type ?? body.type ?? 'EXPENSE', parentId: parent?.id ?? null, color: body.color, icon: body.icon, active: true };
  db.categories.push(c);
  return { ...c, children: [] };
});
on('POST', '/categories/defaults', ({ db }) => {
  const created = defaultCategories(db.categories);
  db.categories.push(...created);
  return { created: created.length };
});
on('PUT', '/categories/:id', ({ db, p, body }) => ({ ...Object.assign(find(db.categories, p[0]), body), children: [] }));
on('POST', '/categories/:id/activate', ({ db, p }) => ({ ...Object.assign(find(db.categories, p[0]), { active: true }), children: [] }));
on('POST', '/categories/:id/deactivate', ({ db, p }) => ({ ...Object.assign(find(db.categories, p[0]), { active: false }), children: [] }));
on('DELETE', '/categories/:id', ({ db, p }) => {
  const used = db.categories.some((c) => c.parentId === p[0]) || db.transactions.some((t) => t.categoryId === p[0]);
  if (used) fail('Esta categoria está em uso. Desative em vez de excluir.');
  drop(db.categories, p[0]);
});

on('GET', '/tags', ({ db }) => db.tags);
on('POST', '/tags', ({ db, body }) => { const t = { id: newId(), name: body.name, color: body.color }; db.tags.push(t); return t; });
on('PUT', '/tags/:id', ({ db, p, body }) => Object.assign(find(db.tags, p[0]), body));
on('DELETE', '/tags/:id', ({ db, p }) => drop(db.tags, p[0]));

on('GET', '/payment-methods', ({ db, q }) => db.methods.filter((m) => flag(q, 'includeInactive') || m.active));
on('POST', '/payment-methods', ({ db, body }) => { const m = { id: newId(), name: body.name, kind: body.kind, active: true }; db.methods.push(m); return m; });
on('PUT', '/payment-methods/:id', ({ db, p, body }) => Object.assign(find(db.methods, p[0]), body));
on('POST', '/payment-methods/:id/activate', ({ db, p }) => Object.assign(find(db.methods, p[0]), { active: true }));
on('POST', '/payment-methods/:id/deactivate', ({ db, p }) => Object.assign(find(db.methods, p[0]), { active: false }));

// ---------- transações ----------

const txView = (t: Tx) => ({
  ...t,
  editable: !t.sourceType && !t.transferGroupId && !t.reversalOfId && !t.reversed && t.status !== 'CANCELED',
  overdue: t.status === 'PLANNED' && (t.dueDate ?? t.competenceDate) < today(),
});

function filtered(db: Db, q: Query) {
  const text = q.get('q')?.toLowerCase();
  const category = q.get('categoryId');
  return db.transactions.filter((t) =>
    (!q.get('from') || t.competenceDate >= q.get('from')!)
    && (!q.get('to') || t.competenceDate <= q.get('to')!)
    && (!category || t.categoryId === category || db.categories.some((c) => c.id === t.categoryId && c.parentId === category))
    && (!q.get('accountId') || t.accountId === q.get('accountId'))
    && (!q.get('paymentMethodId') || t.paymentMethodId === q.get('paymentMethodId'))
    && (!q.get('status') || t.status === q.get('status'))
    && (!q.get('type') || t.type === q.get('type'))
    && (!q.get('tagId') || t.tagIds.includes(q.get('tagId')!))
    && (!text || t.description.toLowerCase().includes(text)));
}

function makeTx(data: Partial<Tx> & Pick<Tx, 'type' | 'description' | 'amount' | 'accountId' | 'competenceDate'>): Tx {
  return {
    id: newId(), dueDate: null, settledDate: null, status: 'PLANNED', categoryId: null, paymentMethodId: null, notes: null,
    transferGroupId: null, reversalOfId: null, reversed: false, sourceType: null, tagIds: [], ...data,
  };
}

function fillTx(body: Body): Partial<Tx> {
  return {
    type: body.type, description: body.description, amount: money(body.amount), competenceDate: body.competenceDate, dueDate: body.dueDate,
    accountId: body.accountId, categoryId: body.categoryId, paymentMethodId: body.paymentMethodId, notes: body.notes, tagIds: body.tagIds ?? [],
    status: body.settled ? 'SETTLED' : 'PLANNED', settledDate: body.settled ? body.settledDate ?? body.competenceDate : null,
  };
}

/** Pagamento marcado por engano: a parcela, a fatura ou a data da conta recorrente volta a ficar em aberto. */
function undoPayment(db: Db, tx: Tx) {
  const source = tx.source ?? fail('Este pagamento é de uma versão antiga da demonstração e não pode ser desfeito.');
  if (tx.sourceType === 'INVOICE_PAYMENT') drop(db.invoicePayments, source.id);
  else if (tx.sourceType === 'RECURRING') {
    const r = db.recurring.find((x) => x.id === source.id);
    if (r) r.settled = r.settled.filter((d) => d !== source.occurrence);
  } else {
    const installment = db.debts.flatMap((d) => d.installments).find((i) => i.id === source.id);
    if (!installment) return;
    installment.paid = money(installment.paid - (source.amount ?? 0));
    if (installment.paid <= 0) Object.assign(installment, { paid: 0, adjustment: 0, lastPaymentDate: null });
  }
}

function reverseTx(db: Db, original: Tx, date: string): Tx {
  original.reversed = true;
  const reversal = makeTx({ ...original, id: newId(), type: original.type === 'INCOME' ? 'EXPENSE' : 'INCOME', description: `Estorno: ${original.description}`.slice(0, 120), competenceDate: date, settledDate: date, reversalOfId: original.id, reversed: false, sourceType: null, source: undefined });
  db.transactions.push(reversal);
  return reversal;
}

on('GET', '/transactions', ({ db, q }) => {
  const sort = q.get('sort') ?? 'competenceDate';
  const dir = q.get('dir') === 'asc' ? 1 : -1;
  const key = (t: Tx) => (sort === 'amount' ? t.amount : sort === 'description' ? t.description : sort === 'dueDate' ? t.dueDate ?? '' : t.competenceDate);
  const all = filtered(db, q).sort((a, b) => (key(a) > key(b) ? dir : key(a) < key(b) ? -dir : 0));
  const page = Number(q.get('page') ?? 0);
  const size = Number(q.get('size') ?? 20);
  return { content: all.slice(page * size, (page + 1) * size).map(txView), totalElements: all.length, totalPages: Math.ceil(all.length / size), page, size };
});
on('GET', '/transactions/summary', ({ db, q }) => {
  const list = filtered(db, q).filter((t) => t.status !== 'CANCELED');
  const counted = list.filter((t) => !t.reversed && !t.reversalOfId);
  const total = (type: string, status: string) => sum(counted.filter((t) => t.type === type && t.status === status), (t) => t.amount);
  const income = total('INCOME', 'SETTLED');
  const expense = total('EXPENSE', 'SETTLED');
  return { income, expense, result: money(income - expense), plannedIncome: total('INCOME', 'PLANNED'), plannedExpense: total('EXPENSE', 'PLANNED'), count: list.length };
});
on('POST', '/transactions', ({ db, body }) => { const t = makeTx(fillTx(body) as Tx); db.transactions.push(t); return txView(t); });
on('PUT', '/transactions/:id', ({ db, p, body }) => txView(Object.assign(find(db.transactions, p[0]), fillTx(body))));
on('POST', '/transactions/:id/settle', ({ db, p, body }) => txView(Object.assign(find(db.transactions, p[0]), { status: 'SETTLED', settledDate: body.date ?? today() })));
on('POST', '/transactions/:id/cancel', ({ db, p }) => txView(Object.assign(find(db.transactions, p[0]), { status: 'CANCELED', settledDate: null })));
on('POST', '/transactions/:id/reverse', ({ db, p, body }) => {
  const original = find(db.transactions, p[0]);
  if (original.reversed || original.reversalOfId || original.status !== 'SETTLED') fail('Só é possível estornar um lançamento efetivado e ainda não estornado.');
  if (original.sourceType) undoPayment(db, original);
  return txView(reverseTx(db, original, body.date ?? (original.sourceType ? original.settledDate! : today())));
});
on('DELETE', '/transactions/:id', ({ db, p }) => {
  const t = find(db.transactions, p[0]);
  if (t.sourceType) fail('Este lançamento veio de outro módulo e não pode ser excluído aqui.');
  if (t.reversalOfId) find(db.transactions, t.reversalOfId).reversed = false;
  const group = t.transferGroupId;
  db.transactions = db.transactions.filter((x) => x.id !== t.id && (!group || x.transferGroupId !== group));
});
on('POST', '/transfers', ({ db, body }) => {
  if (body.fromAccountId === body.toAccountId) fail('Escolha contas diferentes.', 'toAccountId');
  const date = body.date ?? today();
  const common = { description: body.description || 'Transferência', amount: money(body.amount), competenceDate: date, settledDate: date, status: 'SETTLED' as const, transferGroupId: newId(), notes: body.notes };
  db.transactions.push(makeTx({ ...common, type: 'TRANSFER_OUT', accountId: body.fromAccountId }), makeTx({ ...common, type: 'TRANSFER_IN', accountId: body.toAccountId }));
});

// ---------- importação de extrato (casamento simplificado: sem faturas e dívidas) ----------

interface ImportLine { ref: string; date: string; amount: number; description: string }

const importedRefs = (db: Db, accountId: string) => new Set(db.transactions.filter((t) => t.accountId === accountId && t.importRef).map((t) => t.importRef!));

on('POST', '/imports/preview', ({ db, body }) => {
  const account = find(db.accounts, body.accountId);
  const refs = importedRefs(db, account.id);
  const used = new Set<string>();
  const near = (a: string | null, b: string, days: number) => !!a && Math.abs(daysBetween(a, b)) <= days;
  const plain = (text: string) => text.toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim();
  const lines = (body.lines as ImportLine[]).map((line) => {
    const out = { ref: line.ref, status: 'NEW', matchId: null as string | null, matchDescription: null as string | null, matchDate: null as string | null, suggestedCategoryId: null as string | null };
    if (refs.has(line.ref)) return { ...out, status: 'IMPORTED' };
    if (line.date > today()) return { ...out, status: 'FUTURE' };
    if (line.date < account.openingDate) return { ...out, status: 'BEFORE_OPENING' };
    const type = line.amount < 0 ? 'EXPENSE' : 'INCOME';
    out.suggestedCategoryId = db.transactions.find((t) => t.type === type && t.categoryId && plain(t.description) === plain(line.description))?.categoryId ?? null;
    const same = db.transactions.filter((t) => !used.has(t.id) && t.accountId === account.id && !t.reversed && !t.reversalOfId && t.status !== 'CANCELED'
      && money(signed(t)) === money(line.amount));
    const registered = same.find((t) => t.status === 'SETTLED' && (t.importRef ? t.settledDate === line.date : near(t.settledDate, line.date, 3) || near(t.competenceDate, line.date, 3)));
    const planned = same.find((t) => t.status === 'PLANNED' && near(t.dueDate ?? t.competenceDate, line.date, 10));
    const match = registered ?? planned;
    if (match) {
      used.add(match.id);
      return { ...out, status: registered ? 'REGISTERED' : 'PLANNED', matchId: match.id, matchDescription: match.description, matchDate: registered ? match.settledDate : match.dueDate };
    }
    for (const r of db.recurring) {
      if (!r.active || r.accountId !== account.id || r.type !== type || money(r.amount) !== money(Math.abs(line.amount))) continue;
      const date = recurringDates(r, addDays(line.date, -10), addDays(line.date, 10)).find((d) => !used.has(`${r.id}@${d}`));
      if (date) {
        used.add(`${r.id}@${date}`);
        return { ...out, status: 'RECURRING', matchId: r.id, matchDescription: r.description, matchDate: date };
      }
    }
    return out;
  });
  return { openingDate: account.openingDate, lines };
});

on('POST', '/imports', ({ db, body }) => {
  const account = find(db.accounts, body.accountId);
  const refs = importedRefs(db, account.id);
  const done = { importId: null as string | null, created: 0, settled: 0, skipped: 0 };
  const items: DemoImport['items'] = [];
  for (const { line, action, categoryId, matchId, matchDate } of body.entries) {
    if (refs.has(line.ref)) { done.skipped += 1; continue; }
    refs.add(line.ref);
    if (line.date > today() || line.date < account.openingDate) fail(`"${line.description}": data fora do período da conta.`, 'entries', 422);
    const common = { settledDate: line.date, status: 'SETTLED' as const, importRef: line.ref };
    let tx: Tx;
    let recurringId: string | null = null;
    if (action === 'CREATE') {
      tx = makeTx({ ...common, type: line.amount < 0 ? 'EXPENSE' : 'INCOME', description: line.description.slice(0, 120), amount: money(Math.abs(line.amount)), accountId: account.id, categoryId, competenceDate: line.date });
      db.transactions.push(tx);
      done.created += 1;
    } else if (action === 'SETTLE_PLANNED') {
      tx = Object.assign(find(db.transactions, matchId), common);
      done.settled += 1;
    } else {
      const r = find(db.recurring, matchId);
      r.settled.push(matchDate);
      recurringId = r.id;
      tx = makeTx({ ...common, type: r.type, description: r.description, amount: r.amount, accountId: r.accountId, categoryId: r.categoryId, paymentMethodId: r.paymentMethodId, competenceDate: matchDate, sourceType: 'RECURRING', source: { id: r.id, occurrence: matchDate } });
      db.transactions.push(tx);
      done.settled += 1;
    }
    items.push({ txId: tx.id, settledPlanned: action === 'SETTLE_PLANNED', recurringId, snapshot: JSON.stringify(tx) });
  }
  if (items.length) {
    done.importId = newId();
    (db.imports ??= []).unshift({ id: done.importId, accountId: account.id, createdAt: new Date().toISOString(), created: done.created, settled: done.settled, items });
  }
  return done;
});

function undoPlan(db: Db, batch: DemoImport) {
  const plan = { remove: [] as { tx: Tx; recurringId: string | null }[], reopen: [] as Tx[], changed: [] as Tx[] };
  for (const item of batch.items) {
    const tx = db.transactions.find((t) => t.id === item.txId);
    if (!tx) continue;
    if (JSON.stringify(tx) !== item.snapshot) plan.changed.push(tx);
    else if (item.settledPlanned) plan.reopen.push(tx);
    else plan.remove.push({ tx, recurringId: item.recurringId });
  }
  return plan;
}

on('GET', '/imports', ({ db }) => (db.imports ?? []).slice(0, 5).map(({ items: _, ...batch }) => {
  const plan = undoPlan(db, { ...batch, items: _ });
  return { ...batch, accountName: find(db.accounts, batch.accountId).name, toRemove: plan.remove.length, toReopen: plan.reopen.length, changed: plan.changed.map((t) => ({ description: t.description, amount: t.amount, date: t.competenceDate })) };
}));

on('POST', '/imports/:id/undo', ({ db, p }) => {
  const batch = find(db.imports ?? [], p[0]);
  const plan = undoPlan(db, batch);
  // como no servidor: nada liquidado é apagado, cada lançamento é estornado na data em que foi liquidado
  const reverse = (tx: Tx) => { tx.importRef = undefined; reverseTx(db, tx, tx.settledDate!); };
  for (const t of plan.reopen) {
    const open = makeTx({ ...t, id: newId(), status: 'PLANNED', settledDate: null, dueDate: t.dueDate ?? t.competenceDate, importRef: undefined });
    db.transactions.push(open);
    for (const item of db.costItems) if (item.transactionId === t.id) item.transactionId = open.id;
    reverse(t);
  }
  for (const { tx, recurringId } of plan.remove) {
    const r = db.recurring.find((x) => x.id === recurringId);
    if (r) r.settled = r.settled.filter((d) => d !== tx.competenceDate);
    reverse(tx);
  }
  drop(db.imports!, batch.id);
  return { removed: plan.remove.length, reopened: plan.reopen.length, kept: plan.changed.length };
});

// ---------- orçamentos ----------

function budgetView(db: Db, b: Db['budgets'][number]) {
  const inside = new Set([b.categoryId, ...db.categories.filter((c) => c.parentId === b.categoryId).map((c) => c.id)]);
  const spent = sum(ledger(db, `${b.month}-01`, `${b.month}-31`).filter((e) => !e.income && e.categoryId && inside.has(e.categoryId)), (e) => e.amount);
  const percentageUsed = b.limitAmount ? Math.round((spent / b.limitAmount) * 100) : 0;
  return {
    ...b, categoryName: db.categories.find((c) => c.id === b.categoryId)?.name ?? 'Categoria', spentAmount: spent,
    remainingAmount: money(b.limitAmount - spent), percentageUsed, status: percentageUsed > 100 ? 'EXCEEDED' : percentageUsed >= 80 ? 'WARNING' : 'OK',
  };
}
on('GET', '/budgets', ({ db, q }) => db.budgets.filter((b) => b.month === q.get('month')).map((b) => budgetView(db, b)));
on('PUT', '/budgets', ({ db, body }) => {
  let budget = db.budgets.find((b) => b.categoryId === body.categoryId && b.month === body.month);
  if (!budget) db.budgets.push((budget = { id: newId(), categoryId: body.categoryId, month: body.month, limitAmount: 0 }));
  budget.limitAmount = money(body.limitAmount);
  return budgetView(db, budget);
});
on('DELETE', '/budgets/:id', ({ db, p }) => drop(db.budgets, p[0]));

// ---------- metas de economia ----------

function goalView(db: Db, goal: Goal) {
  const entries = (db.goalEntries ?? []).filter((e) => e.goalId === goal.id).sort((a, b) => a.date.localeCompare(b.date));
  const saved = sum(entries, (e) => e.amount);
  const remaining = money(Math.max(0, goal.targetAmount - saved));
  const [y, m] = today().split('-').map(Number);
  const [ty, tm] = (goal.targetDate ?? today()).split('-').map(Number);
  const months = (ty - y) * 12 + (tm - m) + 1;
  const perMonth = goal.targetDate && remaining > 0 && goal.targetDate >= today() ? Math.ceil(Math.round(remaining * 100) / months) / 100 : null;
  return { ...goal, saved, remaining, perMonth, entries: entries.map(({ goalId: _, ...e }) => e) };
}

function goalFields(body: Body, current?: Goal) {
  if (body.targetDate && body.targetDate !== current?.targetDate && body.targetDate < today()) fail('O prazo não pode ser uma data que já passou.', 'targetDate', 422);
  return { name: String(body.name).trim(), targetAmount: money(body.targetAmount), targetDate: body.targetDate || null };
}

on('GET', '/goals', ({ db }) => {
  const goals = (db.goals ?? []).map((g) => goalView(db, g));
  return { totalTarget: sum(goals, (g) => g.targetAmount), totalSaved: sum(goals, (g) => g.saved), goals };
});
on('POST', '/goals', ({ db, body }) => {
  const goal = { id: newId(), ...goalFields(body) };
  (db.goals ??= []).push(goal);
  return goalView(db, goal);
});
on('PUT', '/goals/:id', ({ db, p, body }) => {
  const goal = find(db.goals ?? [], p[0]);
  return goalView(db, Object.assign(goal, goalFields(body, goal)));
});
on('DELETE', '/goals/:id', ({ db, p }) => {
  drop(db.goals ?? [], p[0]);
  db.goalEntries = (db.goalEntries ?? []).filter((e) => e.goalId !== p[0]);
});
on('POST', '/goals/:id/entries', ({ db, p, body }) => {
  const goal = find(db.goals ?? [], p[0]);
  const amount = money(body.amount);
  if (money(goalView(db, goal).saved + amount) < 0) fail('Não é possível retirar mais do que está guardado.', 'amount', 422);
  (db.goalEntries ??= []).push({ id: newId(), goalId: goal.id, amount, date: body.date ?? today(), note: body.note ?? null });
  return goalView(db, goal);
});
on('DELETE', '/goals/:id/entries/:entry', ({ db, p }) => {
  const goal = find(db.goals ?? [], p[0]);
  const entry = find(db.goalEntries ?? [], p[1]);
  if (money(goalView(db, goal).saved - entry.amount) < 0) fail('Excluir este lançamento deixaria o total guardado negativo.', undefined, 422);
  drop(db.goalEntries ?? [], p[1]);
  return goalView(db, goal);
});

// ---------- cartões e faturas ----------

const invoiceId = (cardId: string, closingDate: string) => `${cardId}_${closingDate}`;

function invoices(db: Db, card: Card) {
  const map = new Map<string, { closingDate: string; dueDate: string; total: number }>();
  const add = (closingDate: string, dueDate: string, amount: number) => {
    const current = map.get(closingDate) ?? { closingDate, dueDate, total: 0 };
    current.total = money(current.total + amount);
    map.set(closingDate, current);
  };
  const now = invoiceDates(card, today(), 0);
  add(now.closingDate, now.dueDate, 0);
  db.purchases.filter((x) => x.cardId === card.id).forEach((x) => x.installments.forEach((i) => add(i.closingDate, i.dueDate, i.amount)));
  return [...map.values()].sort((a, b) => a.closingDate.localeCompare(b.closingDate)).map((inv) => {
    const id = invoiceId(card.id, inv.closingDate);
    const paid = sum(db.invoicePayments.filter((x) => x.invoiceId === id), (x) => x.amount);
    const remaining = money(Math.max(0, inv.total - paid));
    const status = inv.total > 0 && remaining === 0 ? 'PAID' : inv.dueDate < today() && remaining > 0 ? 'OVERDUE' : inv.closingDate <= today() ? 'CLOSED' : 'OPEN';
    return { id, cardId: card.id, cardName: card.name, closingDate: inv.closingDate, dueDate: inv.dueDate, total: inv.total, paid, remaining, status };
  });
}

function cardView(db: Db, card: Card) {
  const list = invoices(db, card);
  const committed = sum(list, (i) => i.remaining);
  const current = list.find((i) => i.closingDate > today()) ?? null;
  return { ...card, committedLimit: committed, availableLimit: money(card.creditLimit - committed), currentInvoice: current, openInvoicesTotal: committed };
}

const paidInstallment = (db: Db, card: Card, closingDate: string) => invoices(db, card).find((i) => i.closingDate === closingDate)?.status === 'PAID';

function purchaseView(db: Db, x: Purchase) {
  const card = find(db.cards, x.cardId);
  const installments = x.installments.map((i) => ({
    number: i.number, amount: i.amount, invoiceId: invoiceId(card.id, i.closingDate), closingDate: i.closingDate, dueDate: i.dueDate,
    paidDate: paidInstallment(db, card, i.closingDate) ? i.dueDate : null,
  }));
  const paid = installments.filter((i) => i.paidDate);
  const paidTotal = sum(paid, (i) => i.amount);
  return { ...x, installmentsCount: installments.length, installments, paidTotal, remainingTotal: money(x.totalAmount - paidTotal), paidCount: paid.length, remainingCount: installments.length - paid.length };
}

function invoiceDetail(db: Db, id: string) {
  const card = find(db.cards, id.split('_')[0]);
  const summary = invoices(db, card).find((i) => i.id === id) ?? fail('Fatura não encontrada.', undefined, 404);
  const lines = db.purchases.filter((x) => x.cardId === card.id).flatMap((x) =>
    x.installments.filter((i) => i.closingDate === summary.closingDate).map((i) => ({
      installmentId: i.id, purchaseId: x.id, description: x.description, number: i.number, count: x.installments.length, amount: i.amount,
      purchaseDate: x.purchaseDate, paid: summary.status === 'PAID',
    })));
  return { summary, lines, payments: db.invoicePayments.filter((x) => x.invoiceId === id).map(({ invoiceId: _, ...x }) => x) };
}

on('GET', '/credit-cards', ({ db, q }) => db.cards.filter((c) => flag(q, 'includeInactive') || c.active).map((c) => cardView(db, c)));
on('POST', '/credit-cards', ({ db, body }) => { const c = { ...(body as any), id: newId(), active: true }; db.cards.push(c); return cardView(db, c); });
on('PUT', '/credit-cards/:id', ({ db, p, body }) => cardView(db, Object.assign(find(db.cards, p[0]), body)));
on('POST', '/credit-cards/:id/activate', ({ db, p }) => cardView(db, Object.assign(find(db.cards, p[0]), { active: true })));
on('POST', '/credit-cards/:id/deactivate', ({ db, p }) => cardView(db, Object.assign(find(db.cards, p[0]), { active: false })));
on('GET', '/credit-cards/:id/purchases', ({ db, p }) => db.purchases.filter((x) => x.cardId === p[0]).map((x) => purchaseView(db, x)));
on('POST', '/purchases', ({ db, body }) => {
  const card = find(db.cards, body.cardId);
  const purchase: Purchase = {
    id: newId(), cardId: card.id, description: body.description, totalAmount: money(body.totalAmount), purchaseDate: body.purchaseDate, categoryId: body.categoryId, notes: body.notes,
    installments: splitCents(body.totalAmount, body.installments).map((amount, i) => ({ id: newId(), number: i + 1, amount, ...invoiceDates(card, body.purchaseDate, i) })),
  };
  db.purchases.push(purchase);
  return purchaseView(db, purchase);
});
on('DELETE', '/purchases/:id', ({ db, p }) => drop(db.purchases, p[0]));
on('GET', '/invoices', ({ db, q }) => invoices(db, find(db.cards, q.get('cardId')!)).reverse());
on('GET', '/invoices/:id', ({ db, p }) => invoiceDetail(db, decodeURIComponent(p[0])));
on('POST', '/invoices/:id/payments', ({ db, p, body }) => {
  const id = decodeURIComponent(p[0]);
  const { summary } = invoiceDetail(db, id);
  const card = find(db.cards, summary.cardId);
  const amount = money(body.amount);
  if (amount <= 0 || amount > summary.remaining) fail('Informe um valor entre zero e o que falta pagar.', 'amount');
  const accountId = body.accountId ?? card.paymentAccountId;
  const date = body.paidDate ?? today();
  const paymentId = newId();
  db.invoicePayments.push({ id: paymentId, invoiceId: id, accountId, amount, paidDate: date });
  db.transactions.push(makeTx({ type: 'EXPENSE', description: `Fatura ${card.name}`, amount, accountId, competenceDate: date, settledDate: date, status: 'SETTLED', sourceType: 'INVOICE_PAYMENT', source: { id: paymentId } }));
  return invoiceDetail(db, id);
});

// ---------- dívidas ----------

function installmentView(i: DebtInstallment) {
  const totalDue = money(i.principal + i.interest + i.adjustment);
  const remaining = money(Math.max(0, totalDue - i.paid));
  const status = remaining === 0 ? 'PAID' : i.dueDate < today() ? 'OVERDUE' : i.paid > 0 ? 'PARTIAL' : 'OPEN';
  return { ...i, totalDue, remaining, status, suggestedPenalty: status === 'OVERDUE' && i.adjustment <= 0 ? money(remaining * 0.02) : 0 };
}

function debtView(d: Debt) {
  const installments = d.installments.map(installmentView);
  const open = installments.filter((i) => i.remaining > 0);
  return {
    ...d, installments, installmentsCount: installments.length, totalDue: sum(installments, (i) => i.totalDue), totalPaid: sum(installments, (i) => i.paid),
    remaining: sum(installments, (i) => i.remaining), paidInstallments: installments.length - open.length, remainingInstallments: open.length,
    status: open.length === 0 ? 'PAID' : open.some((i) => i.status === 'OVERDUE') ? 'OVERDUE' : 'ACTIVE', nextDueDate: open[0]?.dueDate ?? null,
  };
}

const allInstallments = (db: Db) => db.debts.flatMap((d) => d.installments.map((i) => {
  const v = installmentView(i);
  return { id: i.id, debtId: d.id, debtName: d.name, creditor: d.creditor, number: i.number, count: d.installments.length, dueDate: i.dueDate, totalDue: v.totalDue, paid: v.paid, remaining: v.remaining, status: v.status };
})).sort((a, b) => a.dueDate.localeCompare(b.dueDate));

on('GET', '/debts', ({ db }) => db.debts.map(debtView));
on('GET', '/debts/summary', ({ db, q }) => {
  const debts = db.debts.map(debtView);
  const list = allInstallments(db);
  const open = list.filter((i) => i.remaining > 0);
  const overdue = open.filter((i) => i.status === 'OVERDUE');
  return {
    totalOriginal: sum(debts, (d) => d.originalAmount), totalDue: sum(debts, (d) => d.totalDue), totalPaid: sum(debts, (d) => d.totalPaid), totalRemaining: sum(debts, (d) => d.remaining),
    activeDebts: debts.filter((d) => d.status !== 'PAID').length, remainingInstallments: open.length, overdueInstallments: overdue.length,
    overdueAmount: sum(overdue, (i) => i.remaining), upcoming: open.slice(0, 6),
    forecast: months(monthOf(today()), Number(q.get('months') ?? 12)).map((month) => {
      const inMonth = list.filter((i) => monthOf(i.dueDate) === month);
      return { month, planned: sum(inMonth, (i) => i.totalDue), paid: sum(inMonth, (i) => i.paid) };
    }),
  };
});
on('GET', '/debts/installments', ({ db, q }) => allInstallments(db).filter((i) => i.dueDate >= q.get('from')! && i.dueDate <= q.get('to')!));
on('GET', '/debts/:id', ({ db, p }) => debtView(find(db.debts, p[0])));
on('POST', '/debts', ({ db, body }) => {
  const debt: Debt = {
    ...(body as any), id: newId(),
    installments: splitCents(body.originalAmount, body.installments).map((principal, i) => ({
      id: newId(), number: i + 1, principal, interest: money(principal * ((body.interestRate ?? 0) / 100)), adjustment: 0, paid: 0,
      dueDate: addMonths(body.firstDueDate, i, parse(body.firstDueDate).getDate()), lastPaymentDate: null,
    })),
  };
  db.debts.push(debt);
  return debtView(debt);
});
on('DELETE', '/debts/:id', ({ db, p }) => drop(db.debts, p[0]));
on('POST', '/debts/installments/:id/payments', ({ db, p, body }) => {
  const debt = db.debts.find((d) => d.installments.some((i) => i.id === p[0])) ?? fail('Parcela não encontrada.', undefined, 404);
  const installment = find(debt.installments, p[0]);
  const date = body.paidDate ?? today();
  installment.adjustment = money(installment.adjustment + (body.lateFee ?? 0) - (body.discount ?? 0));
  if (money(body.amount) > installmentView(installment).remaining) fail('O valor passa do que falta pagar.', 'amount');
  installment.paid = money(installment.paid + body.amount);
  installment.lastPaymentDate = date;
  db.transactions.push(makeTx({ type: 'EXPENSE', description: `${debt.name} (${installment.number}/${debt.installments.length})`, amount: money(body.amount), accountId: body.accountId, categoryId: debt.categoryId, competenceDate: date, settledDate: date, status: 'SETTLED', sourceType: 'DEBT_PAYMENT', source: { id: installment.id, amount: money(body.amount) } }));
  return debtView(debt);
});

// ---------- tarefas ----------

const ruleOf = (input: Body | null | undefined, start: string | null): Rule | null => (input && start ? { ...(input as Rule), start } : null);

function taskView(db: Db, t: Task): Record<string, unknown> {
  const now = today();
  const subtasks = db.tasks.filter((x) => x.parentTaskId === t.id).map((x) => taskView(db, x));
  const { doneDates, ...rest } = t;
  const next = t.recurrence ? occurrences(t.recurrence, now, addDays(now, 400)).find((d) => !doneDates.includes(d)) ?? null : null;
  const open = t.status === 'PENDING' || t.status === 'IN_PROGRESS';
  return { ...rest, overdue: !t.recurrence && open && !!t.date && t.date < now, nextOccurrence: next, subtasks, subtaskTotal: subtasks.length, subtaskDone: subtasks.filter((x) => x.status === 'DONE').length };
}

function fillTask(body: Body): Partial<Task> {
  const out: Partial<Task> = {
    title: body.title, description: body.description, date: body.date, startTime: body.startTime, endTime: body.endTime, priority: body.priority,
    categoryId: body.categoryId, notes: body.notes, tagIds: body.tagIds ?? [],
  };
  if (body.status) out.status = body.status;
  if (body.recurrence !== undefined) out.recurrence = ruleOf(body.recurrence, body.date);
  return out;
}

function newTask(data: Partial<Task>): Task {
  return {
    id: newId(), parentTaskId: null, title: '', description: null, date: null, startTime: null, endTime: null, priority: 'NORMAL', status: 'PENDING',
    categoryId: null, notes: null, completedAt: null, tagIds: [], recurrence: null, doneDates: [], ...data,
  };
}

on('GET', '/tasks', ({ db, q }) => {
  const text = q.get('q')?.toLowerCase();
  return db.tasks.filter((t) => !t.parentTaskId
    && (!q.get('status') || t.status === q.get('status'))
    && (!q.get('priority') || t.priority === q.get('priority'))
    && (!q.get('categoryId') || t.categoryId === q.get('categoryId'))
    && (!q.get('from') || (t.date ?? '') >= q.get('from')!)
    && (!q.get('to') || (t.date ?? '9999') <= q.get('to')!)
    && (!text || t.title.toLowerCase().includes(text)))
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'))
    .map((t) => taskView(db, t));
});
on('GET', '/tasks/history', ({ db, q }) => db.tasks.filter((t) => t.completedAt && t.completedAt.slice(0, 10) >= q.get('from')! && t.completedAt.slice(0, 10) <= q.get('to')!)
  .map((t) => ({ taskId: t.id, title: t.title, completedAt: t.completedAt, occurrenceDate: null })));
on('GET', '/tasks/:id', ({ db, p }) => taskView(db, find(db.tasks, p[0])));
on('POST', '/tasks', ({ db, body }) => { const t = newTask({ ...fillTask(body), parentTaskId: body.parentTaskId ?? null }); db.tasks.push(t); return taskView(db, t); });
on('PUT', '/tasks/:id', ({ db, p, body }) => taskView(db, Object.assign(find(db.tasks, p[0]), fillTask(body))));
on('PATCH', '/tasks/:id/schedule', ({ db, p, body }) => taskView(db, Object.assign(find(db.tasks, p[0]), { date: body.date, startTime: body.startTime, endTime: body.endTime })));
on('POST', '/tasks/:id/status', ({ db, p, q, body }) => {
  const t = find(db.tasks, p[0]);
  const occurrence = q.get('occurrence');
  if (occurrence) {
    t.doneDates = t.doneDates.filter((d) => d !== occurrence);
    if (body.status === 'DONE') t.doneDates.push(occurrence);
  } else {
    t.status = body.status;
    t.completedAt = body.status === 'DONE' ? new Date().toISOString() : null;
  }
  return taskView(db, t);
});
on('POST', '/tasks/:id/duplicate', ({ db, p }) => {
  const source = find(db.tasks, p[0]);
  const copy = newTask({ ...source, id: newId(), title: `${source.title} (cópia)`, status: 'PENDING', completedAt: null, doneDates: [] });
  db.tasks.push(copy);
  return taskView(db, copy);
});
on('DELETE', '/tasks/:id', ({ db, p }) => { db.tasks = db.tasks.filter((t) => t.id !== p[0] && t.parentTaskId !== p[0]); });

// ---------- eventos ----------

const eventView = (db: Db, e: AgendaEvent) => ({
  ...e,
  hasConflict: !!(e.startTime && e.endTime) && db.events.some((o) => o.id !== e.id && o.date === e.date && o.startTime && o.endTime && o.startTime < e.endTime! && o.endTime > e.startTime!),
});

function fillEvent(body: Body): Partial<AgendaEvent> {
  const out: Partial<AgendaEvent> = {
    title: body.title, description: body.description, date: body.date, startTime: body.allDay ? null : body.startTime, endTime: body.allDay ? null : body.endTime,
    allDay: body.allDay, location: body.location, categoryId: body.categoryId, notes: body.notes, tagIds: body.tagIds ?? [],
  };
  if (body.recurrence !== undefined) out.recurrence = ruleOf(body.recurrence, body.date);
  return out;
}

on('GET', '/events', ({ db, q }) => db.events.filter((e) => (!q.get('from') || e.date >= q.get('from')!) && (!q.get('to') || e.date <= q.get('to')!))
  .sort((a, b) => a.date.localeCompare(b.date)).map((e) => eventView(db, e)));
on('GET', '/events/:id', ({ db, p }) => eventView(db, find(db.events, p[0])));
on('POST', '/events', ({ db, body }) => {
  const e = { id: newId(), status: 'SCHEDULED', recurrence: null, ...fillEvent(body) } as AgendaEvent;
  db.events.push(e);
  return eventView(db, e);
});
on('PUT', '/events/:id', ({ db, p, body }) => eventView(db, Object.assign(find(db.events, p[0]), fillEvent(body))));
on('PATCH', '/events/:id/schedule', ({ db, p, body }) => eventView(db, Object.assign(find(db.events, p[0]), { date: body.date, startTime: body.startTime, endTime: body.endTime, allDay: body.allDay ?? !body.startTime })));
on('POST', '/events/:id/status', ({ db, p, body }) => eventView(db, Object.assign(find(db.events, p[0]), { status: body.status })));
on('POST', '/events/:id/duplicate', ({ db, p }) => {
  const source = find(db.events, p[0]);
  const copy = { ...source, id: newId(), title: `${source.title} (cópia)`, status: 'SCHEDULED' as const };
  db.events.push(copy);
  return eventView(db, copy);
});
on('DELETE', '/events/:id', ({ db, p }) => {
  drop(db.events, p[0]);
  db.costItems = db.costItems.filter((i) => i.eventId !== p[0]);
  db.reserves = db.reserves.filter((r) => r.eventId !== p[0]);
});

// ---------- contas recorrentes ----------

const recurringDates = (r: Recurring, from: string, to: string) => occurrences(r.recurrence, from, to).filter((d) => !r.settled.includes(d));

const recurringView = (r: Recurring) => {
  const { settled: _, ...rest } = r;
  return { ...rest, nextOccurrence: r.active ? recurringDates(r, today(), addDays(today(), 800))[0] ?? null : null };
};

const fillRecurring = (body: Body) => ({
  description: body.description, type: body.type, amount: money(body.amount), accountId: body.accountId, categoryId: body.categoryId,
  paymentMethodId: body.paymentMethodId, notes: body.notes, recurrence: { ...body.recurrence, start: body.startDate },
});

on('GET', '/recurring', ({ db }) => db.recurring.map(recurringView));
on('POST', '/recurring', ({ db, body }) => { const r = { id: newId(), active: true, settled: [], ...fillRecurring(body) }; db.recurring.push(r); return recurringView(r); });
on('PUT', '/recurring/:id', ({ db, p, body }) => recurringView(Object.assign(find(db.recurring, p[0]), fillRecurring(body))));
on('POST', '/recurring/:id/activate', ({ db, p }) => recurringView(Object.assign(find(db.recurring, p[0]), { active: true })));
on('POST', '/recurring/:id/deactivate', ({ db, p }) => recurringView(Object.assign(find(db.recurring, p[0]), { active: false })));
on('POST', '/recurring/:id/settle', ({ db, p, body }) => {
  const r = find(db.recurring, p[0]);
  if (r.settled.includes(body.occurrence)) fail('Esta ocorrência já foi registrada.');
  r.settled.push(body.occurrence);
  const date = body.settledDate ?? today();
  db.transactions.push(makeTx({ type: r.type, description: r.description, amount: r.amount, accountId: r.accountId, categoryId: r.categoryId, paymentMethodId: r.paymentMethodId, competenceDate: body.occurrence, settledDate: date, status: 'SETTLED', sourceType: 'RECURRING', source: { id: r.id, occurrence: body.occurrence } }));
});
on('DELETE', '/recurring/:id', ({ db, p }) => drop(db.recurring, p[0]));

// ---------- calendário ----------

interface Item {
  id: string; type: string; sourceId: string; title: string; date: string; startTime: string | null; endTime: string | null; allDay: boolean;
  status: string; done: boolean; amount: number | null; direction: 'IN' | 'OUT' | null; recurring: boolean; occurrenceDate: string | null; conflict: boolean;
  priority: string | null; location: string | null; overdue: boolean; categoryId: string | null; editable: boolean;
}

function calendarItems(db: Db, from: string, to: string): Item[] {
  const now = today();
  const out: Item[] = [];
  const add = (item: Partial<Item> & Pick<Item, 'type' | 'sourceId' | 'title' | 'date' | 'status'>) => out.push({
    id: `${item.type}:${item.sourceId}${item.occurrenceDate ? `:${item.occurrenceDate}` : ''}`, startTime: null, endTime: null, allDay: !item.startTime, done: false,
    amount: null, direction: null, recurring: false, occurrenceDate: null, conflict: false, priority: null, location: null, overdue: false, categoryId: null, editable: false, ...item,
  });
  const inRange = (d: string) => d >= from && d <= to;

  for (const t of db.tasks) {
    if (t.parentTaskId) continue;
    const dates = t.recurrence ? occurrences(t.recurrence, from, to) : t.date && inRange(t.date) ? [t.date] : [];
    for (const date of dates) {
      const status = t.recurrence ? (t.doneDates.includes(date) ? 'DONE' : 'PENDING') : t.status;
      add({ type: 'TASK', sourceId: t.id, title: t.title, date, status, done: status === 'DONE', startTime: t.startTime, endTime: t.endTime, priority: t.priority, categoryId: t.categoryId, recurring: !!t.recurrence, occurrenceDate: t.recurrence ? date : null, overdue: (status === 'PENDING' || status === 'IN_PROGRESS') && date < now, editable: true });
    }
  }
  for (const e of db.events) {
    const dates = e.recurrence ? occurrences(e.recurrence, from, to) : inRange(e.date) ? [e.date] : [];
    for (const date of dates) {
      add({ type: 'EVENT', sourceId: e.id, title: e.title, date, status: e.status, done: e.status === 'DONE', startTime: e.startTime, endTime: e.endTime, allDay: e.allDay, location: e.location, categoryId: e.categoryId, recurring: !!e.recurrence, occurrenceDate: e.recurrence ? date : null, editable: true });
    }
  }
  for (const t of db.transactions) {
    const date = t.dueDate ?? (t.status === 'PLANNED' ? t.competenceDate : null);
    if (!date || !inRange(date) || t.status === 'CANCELED' || t.transferGroupId || t.sourceType) continue;
    const done = t.status === 'SETTLED';
    add({ type: 'BILL', sourceId: t.id, title: t.description, date, status: t.status, done, amount: t.amount, direction: t.type === 'INCOME' ? 'IN' : 'OUT', categoryId: t.categoryId, overdue: !done && date < now });
  }
  for (const r of db.recurring) {
    if (!r.active) continue;
    for (const date of recurringDates(r, from, to)) {
      add({ type: 'RECURRING_BILL', sourceId: r.id, title: r.description, date, status: 'PLANNED', amount: r.amount, direction: r.type === 'INCOME' ? 'IN' : 'OUT', recurring: true, occurrenceDate: date, categoryId: r.categoryId, overdue: date < now });
    }
  }
  for (const i of allInstallments(db)) {
    if (!inRange(i.dueDate)) continue;
    add({ type: 'DEBT_INSTALLMENT', sourceId: i.id, title: `${i.debtName} (${i.number}/${i.count})`, date: i.dueDate, status: i.status, done: i.status === 'PAID', amount: i.status === 'PAID' ? i.totalDue : i.remaining, direction: 'OUT', overdue: i.status === 'OVERDUE' });
  }
  for (const card of db.cards) {
    for (const inv of invoices(db, card)) {
      if (!inRange(inv.dueDate) || inv.total === 0) continue;
      add({ type: 'INVOICE_DUE', sourceId: inv.id, title: `Fatura ${card.name}`, date: inv.dueDate, status: inv.status, done: inv.status === 'PAID', amount: inv.status === 'PAID' ? inv.total : inv.remaining, direction: 'OUT', overdue: inv.status === 'OVERDUE' });
    }
  }
  for (const g of db.goals ?? []) {
    if (!g.targetDate || !inRange(g.targetDate)) continue;
    const done = sum((db.goalEntries ?? []).filter((e) => e.goalId === g.id), (e) => e.amount) >= g.targetAmount;
    add({ type: 'GOAL', sourceId: g.id, title: `Meta: ${g.name}`, date: g.targetDate, status: done ? 'DONE' : 'PLANNED', done, amount: g.targetAmount, overdue: !done && g.targetDate < now });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || (a.startTime ?? '').localeCompare(b.startTime ?? '') || a.title.localeCompare(b.title));
}

on('GET', '/calendar', ({ db, q }) => {
  const types = q.get('types')?.split(',');
  return calendarItems(db, q.get('from')!, q.get('to')!).filter((i) => (!types || types.includes(i.type))
    && (!q.get('categoryId') || i.categoryId === q.get('categoryId'))
    && (!q.get('status') || i.status === q.get('status')));
});

// ---------- painel e relatórios ----------

interface Entry { date: string; amount: number; income: boolean; categoryId: string | null; methodId: string | null; cardName: string | null; accountId: string | null }

/** Receitas e despesas por competência: lançamentos efetivados e parcelas de cartão (sem contar o pagamento da fatura). */
function ledger(db: Db, from: string, to: string): Entry[] {
  const fromTx: Entry[] = db.transactions
    .filter((t) => t.status === 'SETTLED' && !t.transferGroupId && t.sourceType !== 'INVOICE_PAYMENT' && !t.reversed && !t.reversalOfId)
    .map((t) => ({ date: t.competenceDate, amount: t.amount, income: t.type === 'INCOME', categoryId: t.categoryId, methodId: t.paymentMethodId, cardName: null, accountId: t.accountId }));
  const fromCards: Entry[] = db.purchases.flatMap((x) => {
    const card = db.cards.find((c) => c.id === x.cardId);
    return x.installments.map((i) => ({ date: i.closingDate, amount: i.amount, income: false, categoryId: x.categoryId, methodId: null, cardName: card?.name ?? null, accountId: null }));
  });
  return [...fromTx, ...fromCards].filter((e) => e.date >= from && e.date <= to);
}

function months(first: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => addMonths(`${first}-01`, i, 1).slice(0, 7));
}
const lastMonths = (end: string, count: number) => months(addMonths(`${end}-01`, -(count - 1), 1).slice(0, 7), count);
const endOfMonth = (month: string) => { const d = parse(`${month}-01`); return iso(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };

function monthly(db: Db, list: string[]) {
  return list.map((month) => {
    const entries = ledger(db, `${month}-01`, endOfMonth(month));
    const income = sum(entries.filter((e) => e.income), (e) => e.amount);
    const expense = sum(entries.filter((e) => !e.income), (e) => e.amount);
    return { month, income, expense, result: money(income - expense) };
  });
}

function byCategory(db: Db, entries: Entry[]) {
  const totals = new Map<string, number>();
  entries.filter((e) => !e.income).forEach((e) => totals.set(e.categoryId ?? '', money((totals.get(e.categoryId ?? '') ?? 0) + e.amount)));
  return [...totals].map(([id, amount]) => {
    const c = db.categories.find((x) => x.id === id);
    const parent = db.categories.find((x) => x.id === c?.parentId);
    return { categoryId: c?.id ?? null, name: c?.name ?? 'Sem categoria', parentId: parent?.id ?? null, parentName: parent?.name ?? null, amount };
  }).sort((a, b) => b.amount - a.amount);
}

function named(entries: Entry[], name: (e: Entry) => string | null) {
  const totals = new Map<string, number>();
  entries.filter((e) => !e.income).forEach((e) => {
    const key = name(e);
    if (key) totals.set(key, money((totals.get(key) ?? 0) + e.amount));
  });
  return [...totals].map(([n, amount]) => ({ name: n, amount })).sort((a, b) => b.amount - a.amount);
}

const balanceHistory = (db: Db, count: number) => lastMonths(monthOf(today()), count).map((month) => ({
  month,
  value: money(sum(db.accounts.filter((a) => !a.archived), (a) => a.openingBalance)
    + sum(db.transactions.filter((t) => t.status === 'SETTLED' && t.settledDate! <= endOfMonth(month)), signed)),
}));

const debtHistory = (db: Db, count: number) => lastMonths(monthOf(today()), count).map((month) => ({
  month,
  value: sum(db.debts.flatMap((d) => d.installments), (i) => (i.lastPaymentDate && i.lastPaymentDate <= endOfMonth(month) ? installmentView(i).remaining : installmentView(i).totalDue)),
}));

const openOut = (list: Item[]) => list.filter((i) => !i.done && i.direction === 'OUT');

on('GET', '/dashboard', ({ db, q }) => {
  const now = today();
  const month = q.get('month') ?? monthOf(now);
  const entries = ledger(db, `${month}-01`, endOfMonth(month));
  const monthIncome = sum(entries.filter((e) => e.income), (e) => e.amount);
  const monthExpense = sum(entries.filter((e) => !e.income), (e) => e.amount);
  const open = openOut(calendarItems(db, addDays(now, -180), endOfMonth(addMonths(now, 6, 1).slice(0, 7))));
  const due = open.filter((i) => monthOf(i.date) === month);
  const overdue = open.filter((i) => i.overdue);
  const amountOf = (list: Item[]) => sum(list, (i) => i.amount ?? 0);
  const todayTasks = calendarItems(db, now, now).filter((i) => i.type === 'TASK');
  const week = calendarItems(db, now, addDays(now, 7));
  return {
    month, consolidatedBalance: balance(db), monthIncome, monthExpense, monthResult: money(monthIncome - monthExpense),
    billsToPay: amountOf(due), billsToPayCount: due.length, overdueAmount: amountOf(overdue), overdueCount: overdue.length,
    openInvoices: sum(db.cards, (c) => cardView(db, c).openInvoicesTotal), debtsRemaining: sum(db.debts.map(debtView), (d) => d.remaining),
    forecastThisMonth: amountOf(open.filter((i) => monthOf(i.date) === monthOf(now))),
    forecastNextMonths: months(addMonths(now, 1, 1).slice(0, 7), 6).map((m) => ({ month: m, value: amountOf(open.filter((i) => monthOf(i.date) === m)) })),
    tasksToday: todayTasks.length, tasksDoneToday: todayTasks.filter((i) => i.done).length, tasksPending: todayTasks.filter((i) => !i.done && i.status !== 'CANCELED').length,
    tasksOverdue: calendarItems(db, addDays(now, -90), addDays(now, -1)).filter((i) => i.type === 'TASK' && i.overdue).length,
    upcomingEvents: week.filter((i) => i.type === 'EVENT' && !i.done && i.status !== 'CANCELED').slice(0, 8)
      .map((i) => ({ title: i.title, date: i.date, startTime: i.startTime, endTime: i.endTime, allDay: i.allDay, conflict: i.conflict })),
    upcomingCommitments: week.filter((i) => i.type !== 'EVENT' && i.type !== 'TASK' && i.type !== 'GOAL' && !i.done).slice(0, 8)
      .map((i) => ({ type: i.type, title: i.title, date: i.date, amount: i.amount, direction: i.direction, overdue: i.overdue })),
    incomeVsExpense: monthly(db, lastMonths(month, 6)), expenseByCategory: byCategory(db, entries), balanceEvolution: balanceHistory(db, 6),
    debtEvolution: debtHistory(db, 6), byPaymentMethod: named(entries, (e) => db.methods.find((m) => m.id === e.methodId)?.name ?? null),
  };
});

on('GET', '/reports/financial', ({ db, q }) => {
  const from = q.get('from')!;
  const to = q.get('to')!;
  const category = q.get('categoryId');
  const entries = ledger(db, from, to).filter((e) =>
    (!category || e.categoryId === category || db.categories.some((c) => c.id === e.categoryId && c.parentId === category))
    && (!q.get('accountId') || e.accountId === q.get('accountId'))
    && (!q.get('paymentMethodId') || e.methodId === q.get('paymentMethodId')));
  const list: string[] = [];
  for (let m = monthOf(from); m <= monthOf(to) && list.length < 120; m = addMonths(`${m}-01`, 1, 1).slice(0, 7)) list.push(m);
  return {
    from, to, totalIncome: sum(entries.filter((e) => e.income), (e) => e.amount), totalExpense: sum(entries.filter((e) => !e.income), (e) => e.amount),
    monthly: list.map((month) => {
      const inMonth = entries.filter((e) => monthOf(e.date) === month);
      const income = sum(inMonth.filter((e) => e.income), (e) => e.amount);
      const expense = sum(inMonth.filter((e) => !e.income), (e) => e.amount);
      return { month, income, expense, result: money(income - expense) };
    }),
    byCategory: byCategory(db, entries), byPaymentMethod: named(entries, (e) => db.methods.find((m) => m.id === e.methodId)?.name ?? null), byCard: named(entries, (e) => e.cardName),
  };
});
on('GET', '/reports/balance-history', ({ db, q }) => balanceHistory(db, Number(q.get('months') ?? 12)));
on('GET', '/reports/obligations', ({ db, q }) => {
  const count = Number(q.get('months') ?? 12);
  const open = openOut(calendarItems(db, today(), endOfMonth(addMonths(today(), count - 1, 1).slice(0, 7))));
  const future = months(monthOf(today()), count).map((month) => {
    const inMonth = open.filter((i) => monthOf(i.date) === month);
    const of = (type: string) => sum(inMonth.filter((i) => i.type === type), (i) => i.amount ?? 0);
    const debts = of('DEBT_INSTALLMENT');
    const cards = of('INVOICE_DUE');
    const recurring = of('RECURRING_BILL');
    const other = of('BILL');
    return { month, debts, cards, recurring, other, total: money(debts + cards + recurring + other) };
  });
  return {
    future,
    paidByMonth: lastMonths(monthOf(today()), 6).map((month) => ({ month, value: sum(db.transactions.filter((t) => t.status === 'SETTLED' && t.type === 'EXPENSE' && monthOf(t.settledDate!) === month), (t) => t.amount) })),
    debtsRemaining: sum(db.debts.map(debtView), (d) => d.remaining), debtsRemainingHistory: debtHistory(db, 6),
  };
});
on('GET', '/reports/productivity', ({ db, q }) => {
  const from = q.get('from')!;
  const to = q.get('to')!;
  const items = calendarItems(db, from, to);
  const tasks = items.filter((i) => i.type === 'TASK');
  const events = items.filter((i) => i.type === 'EVENT');
  const count = (list: Item[], status: string) => list.filter((i) => i.status === status).length;
  const done = count(tasks, 'DONE');
  const pending = count(tasks, 'PENDING') + count(tasks, 'IN_PROGRESS');
  const hours = items.filter((i) => (i.type === 'TASK' || i.type === 'EVENT') && i.startTime && i.endTime)
    .reduce((acc, i) => acc + (Number(i.endTime!.slice(0, 2)) * 60 + Number(i.endTime!.slice(3, 5)) - Number(i.startTime!.slice(0, 2)) * 60 - Number(i.startTime!.slice(3, 5))) / 60, 0);
  return {
    from, to, tasksDone: done, tasksPending: pending, tasksOverdue: tasks.filter((i) => i.overdue).length, tasksCanceled: count(tasks, 'CANCELED'),
    completionRate: done + pending ? Math.round((done / (done + pending)) * 100) : 0, plannedHours: money(hours),
    eventsDone: count(events, 'DONE'), eventsNotDone: count(events, 'NOT_DONE'), eventsScheduled: count(events, 'SCHEDULED'), eventsCanceled: count(events, 'CANCELED'),
  };
});

// ---------- custo e reserva de eventos ----------

const linkedTx = (db: Db, item: CostItem) => db.transactions.find((t) => t.id === item.transactionId && t.status !== 'CANCELED' && !t.reversed) ?? null;

function linkedPurchase(db: Db, item: CostItem) {
  const purchase = db.purchases.find((x) => x.id === item.cardPurchaseId);
  return purchase ? { view: purchaseView(db, purchase), cardName: find(db.cards, purchase.cardId).name } : null;
}

/** A data planejada; nulo em evento sem repetição. */
function planDate(db: Db, eventId: string, q: Query): string | null {
  if (!find(db.events, eventId).recurrence) return null;
  return q.get('occurrence') ?? fail('Este evento se repete: escolha a data que quer planejar.', 'occurrence');
}

const inPlan = (eventId: string, date: string | null) => (x: { eventId: string; occurrenceDate?: string | null }) =>
  x.eventId === eventId && (x.occurrenceDate ?? null) === date;

/** A data anterior mais próxima que tem custos; se não houver, a próxima depois dela. */
function copySource(db: Db, eventId: string, date: string | null): string | null {
  if (!date) return null;
  const dates = [...new Set(db.costItems.filter((i) => i.eventId === eventId && i.occurrenceDate && i.occurrenceDate !== date).map((i) => i.occurrenceDate!))].sort();
  return dates.filter((d) => d < date).pop() ?? dates[0] ?? null;
}

function planView(db: Db, eventId: string, date: string | null) {
  const event = find(db.events, eventId);
  const items = db.costItems.filter(inPlan(eventId, date));
  const reserves = db.reserves.filter(inPlan(eventId, date)).sort((a, b) => a.date.localeCompare(b.date));
  const offSeries = !!event.recurrence && !!date && !occurrences(event.recurrence, date, date).length;
  // No modo demonstração o status vale para a série inteira.
  const status = offSeries ? 'CANCELED' : event.status;
  const money_ = items.map((item) => {
    const purchase = linkedPurchase(db, item);
    const tx = linkedTx(db, item);
    const paid = purchase ? purchase.view.paidTotal : tx?.status === 'SETTLED' ? tx.amount : 0;
    const due = purchase ? money(purchase.view.totalAmount - paid) : tx ? (tx.status === 'SETTLED' ? 0 : tx.amount) : item.amount;
    return { item, purchase, tx, paid, due };
  });
  const counted = money_.filter((x) => x.item.selected);
  const estimated = sum(counted, (x) => x.item.amount);
  const outstanding = sum(counted, (x) => x.due);
  const paid = sum(money_, (x) => x.paid);
  const reserved = sum(reserves, (r) => r.amount);
  const open = status === 'SCHEDULED';
  const held = open ? money(Math.max(0, reserved - paid)) : 0;
  const toReserve = open ? money(Math.max(0, outstanding - held)) : 0;
  const when = date ?? event.date;
  const daysUntil = daysBetween(today(), when);
  return {
    eventId, occurrenceDate: date, offSeries, copyFrom: items.length || offSeries ? null : copySource(db, eventId, date),
    title: event.title, date: when, status, daysUntil, estimated, paid, reserved, held, toReserve,
    perWeek: toReserve > 0 && daysUntil > 0 ? money(toReserve / Math.max(1, Math.ceil(daysUntil / 7))) : null, outstanding,
    items: money_.map(({ item, purchase, tx }) => {
      const { eventId: _, occurrenceDate: __, ...rest } = item;
      return {
        ...rest, transactionId: tx?.id ?? null, transactionStatus: tx?.status ?? null, transactionAmount: tx?.amount ?? null,
        cardPurchaseId: purchase?.view.id ?? null, cardName: purchase?.cardName ?? null, installments: purchase?.view.installmentsCount ?? null,
        cardTotal: purchase?.view.totalAmount ?? null, cardPaid: purchase?.view.paidTotal ?? null,
      };
    }),
    reserves: reserves.map(({ eventId: _, occurrenceDate: __, ...r }) => r),
  };
}

/** Cada grupo de alternativas fica com exatamente uma escolhida; item sem grupo sempre conta. */
function ensureChoice(db: Db, eventId: string, date: string | null) {
  const items = db.costItems.filter(inPlan(eventId, date));
  items.filter((i) => !i.optionGroup).forEach((i) => { i.selected = true; });
  new Set(items.map((i) => i.optionGroup).filter(Boolean)).forEach((group) => {
    const list = items.filter((i) => i.optionGroup === group);
    const chosen = list.find((i) => i.selected) ?? list[0];
    list.forEach((i) => { i.selected = i === chosen; });
  });
}

const costFields = (body: Body) => ({ description: body.description, categoryId: body.categoryId, amount: money(body.amount), optionGroup: body.optionGroup?.trim() || null });

/** Item escolhido e ainda sem despesa nem compra. */
function payable(db: Db, itemId: string) {
  const item = find(db.costItems, itemId);
  if (!item.selected) fail('Escolha esta alternativa antes de registrar a despesa.');
  if (linkedTx(db, item) || linkedPurchase(db, item)) fail('Este item já tem uma despesa registrada.');
  return item;
}

on('GET', '/event-plans', ({ db }) => {
  const keys = new Map([...db.costItems, ...db.reserves].map((x) => [`${x.eventId}|${x.occurrenceDate ?? ''}`, x]));
  const events = [...keys.values()].map((x) => planView(db, x.eventId, x.occurrenceDate ?? null))
    .sort((a, b) => Number(a.status !== 'SCHEDULED') - Number(b.status !== 'SCHEDULED') || a.date.localeCompare(b.date));
  const totalHeld = sum(events, (e) => e.held);
  // Parte do guardado que já aparece em "a pagar" ou "atrasadas" no início (mesma regra do servidor).
  const from = addDays(today(), -180), to = endOfMonth(today().slice(0, 7));
  const billed = (date: string) => date >= from && date <= to;
  const totalHeldInBills = sum(events, (e) => Math.min(e.held, sum(db.costItems.filter(inPlan(e.eventId, e.occurrenceDate)), (item) => {
    const purchase = linkedPurchase(db, item);
    if (purchase) return sum(purchase.view.installments.filter((i) => !i.paidDate && billed(i.dueDate)), (i) => i.amount);
    const tx = linkedTx(db, item);
    return tx?.status === 'PLANNED' && billed(tx.dueDate ?? tx.competenceDate) ? tx.amount : 0;
  })));
  const goalsSaved = sum(db.goalEntries ?? [], (e) => e.amount);
  return { consolidatedBalance: balance(db), totalHeld, totalHeldInBills, goalsSaved, available: money(balance(db) - totalHeld - goalsSaved), totalToReserve: sum(events, (e) => e.toReserve), events };
});
on('GET', '/events/:id/plan', ({ db, p, q }) => planView(db, p[0], planDate(db, p[0], q)));
on('POST', '/events/:id/plan/items', ({ db, p, q, body }) => {
  const date = planDate(db, p[0], q);
  const fields = costFields(body);
  const selected = !fields.optionGroup || !db.costItems.some((i) => inPlan(p[0], date)(i) && i.optionGroup === fields.optionGroup);
  db.costItems.push({ id: newId(), eventId: p[0], occurrenceDate: date, transactionId: null, selected, ...fields });
  return planView(db, p[0], date);
});
on('PUT', '/events/:id/plan/items/:item', ({ db, p, q, body }) => {
  const date = planDate(db, p[0], q);
  Object.assign(find(db.costItems, p[1]), costFields(body));
  ensureChoice(db, p[0], date);
  return planView(db, p[0], date);
});
on('DELETE', '/events/:id/plan/items/:item', ({ db, p, q }) => {
  const date = planDate(db, p[0], q);
  const item = find(db.costItems, p[1]);
  if (linkedTx(db, item)?.status === 'SETTLED') fail('Este item já foi pago. Estorne a despesa em Transações antes de excluí-lo.');
  if (linkedPurchase(db, item)?.view.paidTotal) fail('Este item já teve parcela paga no cartão. Desfaça o vínculo com a compra antes de excluí-lo.');
  const planned = linkedTx(db, item);
  if (planned?.status === 'PLANNED') planned.status = 'CANCELED';
  drop(db.costItems, p[1]);
  ensureChoice(db, p[0], date);
  return planView(db, p[0], date);
});
on('POST', '/events/:id/plan/items/:item/select', ({ db, p, q }) => {
  const date = planDate(db, p[0], q);
  const chosen = find(db.costItems, p[1]);
  db.costItems.filter((i) => inPlan(p[0], date)(i) && i.optionGroup === chosen.optionGroup && chosen.optionGroup).forEach((i) => { i.selected = i === chosen; });
  return planView(db, p[0], date);
});
on('POST', '/events/:id/plan/items/:item/expense', ({ db, p, q, body }) => {
  const planned = planDate(db, p[0], q);
  const item = payable(db, p[1]);
  const date = body.date ?? today();
  const t = makeTx({ type: 'EXPENSE', description: `${item.description} · ${find(db.events, p[0]).title}`.slice(0, 120), amount: money(body.amount ?? item.amount), accountId: body.accountId, categoryId: item.categoryId, competenceDate: date, dueDate: body.paid ? null : date, settledDate: body.paid ? date : null, status: body.paid ? 'SETTLED' : 'PLANNED' });
  db.transactions.push(t);
  item.transactionId = t.id;
  return planView(db, p[0], planned);
});
on('POST', '/events/:id/plan/items/:item/card-purchase', ({ db, p, q, body }) => {
  const planned = planDate(db, p[0], q);
  const item = payable(db, p[1]);
  if (body.purchaseId) {
    find(db.purchases, body.purchaseId);
    if (db.costItems.some((i) => i.cardPurchaseId === body.purchaseId)) fail('Esta compra já está vinculada a um item de evento.', 'purchaseId');
    item.cardPurchaseId = body.purchaseId;
  } else {
    const card = find(db.cards, body.cardId);
    const purchaseDate = body.date ?? today();
    const total = money(body.amount ?? item.amount);
    const purchase: Purchase = {
      id: newId(), cardId: card.id, description: `${item.description} · ${find(db.events, p[0]).title}`.slice(0, 120), totalAmount: total, purchaseDate, categoryId: item.categoryId, notes: null,
      installments: splitCents(total, body.installments ?? 1).map((amount, i) => ({ id: newId(), number: i + 1, amount, ...invoiceDates(card, purchaseDate, i) })),
    };
    db.purchases.push(purchase);
    item.cardPurchaseId = purchase.id;
  }
  item.transactionId = null;
  return planView(db, p[0], planned);
});
on('DELETE', '/events/:id/plan/items/:item/card-purchase', ({ db, p, q }) => {
  const date = planDate(db, p[0], q);
  find(db.costItems, p[1]).cardPurchaseId = null;
  return planView(db, p[0], date);
});
on('POST', '/events/:id/plan/copy', ({ db, p, q }) => {
  const date = planDate(db, p[0], q);
  if (db.costItems.some(inPlan(p[0], date))) fail('Esta data já tem custos listados.');
  const source = copySource(db, p[0], date) ?? fail('Ainda não há outra data com custos para copiar.');
  db.costItems.filter(inPlan(p[0], source)).forEach((i) => {
    db.costItems.push({ ...i, id: newId(), occurrenceDate: date, transactionId: null, cardPurchaseId: null });
  });
  return planView(db, p[0], date);
});
on('POST', '/events/:id/plan/reserves', ({ db, p, q, body }) => {
  const date = planDate(db, p[0], q);
  const current = sum(db.reserves.filter(inPlan(p[0], date)), (r) => r.amount);
  const amount = money(body.amount);
  if (!amount) fail('Informe um valor diferente de zero.', 'amount');
  if (current + amount < 0) fail('Não é possível liberar mais do que está guardado.', 'amount');
  db.reserves.push({ id: newId(), eventId: p[0], occurrenceDate: date, amount, date: body.date ?? today(), note: body.note?.trim() || null });
  return planView(db, p[0], date);
});
on('DELETE', '/events/:id/plan/reserves/:reserve', ({ db, p, q }) => {
  const date = planDate(db, p[0], q);
  drop(db.reserves, p[1]);
  return planView(db, p[0], date);
});

// ---------- lembretes ----------

function reminders(db: Db, ahead = 0) {
  const now = today();
  const s = db.reminderSettings;
  const lead = (type: string) => (type === 'GOAL' ? null : type === 'EVENT' ? (s.eventsEnabled ? s.eventDays : null) : type === 'TASK' ? (s.tasksEnabled ? s.taskDays : null) : s.billsEnabled ? s.billDays : null);
  let dismissed = 0;
  const items = calendarItems(db, addDays(now, -180), addDays(now, 35)).flatMap((i) => {
    const days = lead(i.type);
    const past = i.date < now;
    if (days === null || i.done || i.status === 'CANCELED') return [];
    if (i.type === 'EVENT' && past) return [];
    if (i.type !== 'EVENT' && i.type !== 'TASK' && !(i.amount && i.amount > 0)) return [];
    const remindOn = addDays(i.date, -days);
    if (remindOn > addDays(now, ahead)) return [];
    const key = `${i.id}@${i.date}`;
    if (db.dismissedReminders.includes(key)) { dismissed += 1; return []; }
    return [{ key, type: i.type, sourceId: i.sourceId, title: i.title, date: i.date, startTime: i.startTime, amount: i.amount, direction: i.direction, location: i.location, remindOn, daysUntil: daysBetween(now, i.date), overdue: past }];
  });
  return { today: now, items, dismissed };
}

on('GET', '/reminders', ({ db, q }) => (db.signedIn ? reminders(db, Number(q.get('ahead') ?? 0)) : fail('Não autenticado.', undefined, 401)));
on('GET', '/reminders/settings', ({ db }) => db.reminderSettings);
on('PUT', '/reminders/settings', ({ db, body }) => Object.assign(db.reminderSettings, body));
on('POST', '/reminders/dismissals', ({ db, body }) => { db.dismissedReminders.push(...body.keys); });
on('DELETE', '/reminders/dismissals', ({ db }) => { db.dismissedReminders = []; });

// ---------- entrada ----------

export async function demoRequest(path: string, method: string, body: unknown): Promise<unknown> {
  const url = new URL(path, 'http://demo');
  const db = load();
  for (const [verb, pattern, handler] of routes) {
    const match = verb === method && url.pathname.match(pattern);
    if (!match) continue;
    try {
      // cópia na entrada e na saída: a tela nunca compartilha objetos com o "banco"
      const result = handler({ db, p: match.slice(1), q: url.searchParams, body: structuredClone((body ?? {}) as Body) });
      if (method !== 'GET') save();
      return result === undefined ? undefined : structuredClone(result);
    } catch (error) {
      discard();
      throw error;
    }
  }
  throw new ApiError(404, 'Isto ainda não está disponível no modo demonstração.');
}
