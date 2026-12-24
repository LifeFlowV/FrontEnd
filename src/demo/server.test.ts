import { beforeAll, describe, expect, it } from 'vitest';

const memory = new Map<string, string>();
beforeAll(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k) },
    configurable: true,
  });
});

const call = async <T = any>(path: string, method = 'GET', body?: unknown) => (await (await import('./server')).demoRequest(path, method, body)) as T;
const month = () => new Date().toLocaleDateString('en-CA').slice(0, 7);

describe('servidor de demonstração', () => {
  it('responde às telas principais com dados coerentes', async () => {
    const accounts = await call('/accounts?includeArchived=false');
    const dashboard = await call(`/dashboard?month=${month()}`);
    expect(accounts).toHaveLength(2);
    expect(dashboard.consolidatedBalance).toBeCloseTo(accounts[0].currentBalance + accounts[1].currentBalance, 2);
    expect(dashboard.incomeVsExpense).toHaveLength(6);
    for (const path of ['/categories?includeInactive=true', '/tags', '/payment-methods', '/transactions?page=0&size=20', '/transactions/summary', `/budgets?month=${month()}`,
      '/credit-cards', '/debts', '/debts/summary?months=12', '/tasks', '/events', '/recurring', '/reminders', '/event-plans', `/reports/financial?from=${month()}-01&to=${month()}-28`,
      '/reports/obligations?months=12', '/reports/balance-history?months=12', `/reports/productivity?from=${month()}-01&to=${month()}-28`, `/calendar?from=${month()}-01&to=${month()}-28`]) {
      await expect(call(path)).resolves.toBeDefined();
    }
  });

  it('registrar uma despesa muda o saldo e uma recusa não grava nada', async () => {
    const [account] = await call('/accounts?includeArchived=false');
    const input = { type: 'EXPENSE', description: 'Teste', amount: 10, competenceDate: `${month()}-01`, dueDate: null, accountId: account.id, categoryId: null, paymentMethodId: null, settled: true, settledDate: null, notes: null, tagIds: [] };
    await call('/transactions', 'POST', input);
    const [after] = await call('/accounts?includeArchived=false');
    expect(after.currentBalance).toBeCloseTo(account.currentBalance - 10, 2);
    await expect(call('/transfers', 'POST', { fromAccountId: account.id, toAccountId: account.id, amount: 1 })).rejects.toThrow('Escolha contas diferentes.');
  });

  it('reserva de evento reduz o que falta guardar', async () => {
    const overview = await call('/event-plans');
    const [trip] = overview.events;
    const updated = await call(`/events/${trip.eventId}/plan/reserves`, 'POST', { amount: 100, note: null });
    expect(updated.toReserve).toBeCloseTo(trip.toReserve - 100, 2);
  });

  it('planeja uma data de evento repetido e lança a compra no cartão', async () => {
    const date = new Date().toLocaleDateString('en-CA');
    const event = await call('/events', 'POST', { title: 'Aula', date, allDay: true, recurrence: { frequency: 'WEEKLY', interval: 1, weekdays: [], monthMode: null, monthDay: null, until: null } });
    const plan = `/events/${event.id}/plan`;
    const first = await call(`${plan}/items?occurrence=${date}`, 'POST', { description: 'Sapato', amount: 90, categoryId: null, optionGroup: null });
    const [card] = await call('/credit-cards');
    const bought = await call(`${plan}/items/${first.items[0].id}/card-purchase?occurrence=${date}`, 'POST', { cardId: card.id, amount: 90, installments: 2, date });
    expect(bought.items[0].cardName).toBe(card.name);
    expect(bought.toReserve).toBeCloseTo(90, 2);
    const next = new Date(Date.now() + 7 * 86_400_000).toLocaleDateString('en-CA');
    const empty = await call(`${plan}?occurrence=${next}`);
    expect(empty.copyFrom).toBe(date);
    const copied = await call(`${plan}/copy?occurrence=${next}`, 'POST');
    expect(copied.items).toHaveLength(1);
    expect(copied.items[0].cardPurchaseId).toBeNull();
  });

  it('paga a fatura do cartão', async () => {
    const [card] = await call('/credit-cards');
    const invoices = await call(`/invoices?cardId=${card.id}`);
    const due = invoices.find((i: any) => i.remaining > 0);
    const detail = await call(`/invoices/${due.id}/payments`, 'POST', { accountId: null, amount: due.remaining, paidDate: null });
    expect(detail.summary.status).toBe('PAID');
  });

  it('importa um extrato sem duplicar ao reenviar', async () => {
    const [account] = await call('/accounts?includeArchived=false');
    const line = { ref: 'ofx:demo-1', date: new Date().toLocaleDateString('en-CA'), amount: -12.34, description: 'Linha do extrato' };
    const body = { accountId: account.id, entries: [{ line, action: 'CREATE', categoryId: null, matchId: null, matchDate: null }] };
    const done = await call('/imports', 'POST', body);
    expect(done).toMatchObject({ created: 1, settled: 0, skipped: 0 });
    await expect(call('/imports', 'POST', body)).resolves.toMatchObject({ created: 0, settled: 0, skipped: 1 });
    const preview = await call('/imports/preview', 'POST', { accountId: account.id, lines: [line] });
    expect(preview.lines[0].status).toBe('IMPORTED');
    await expect(call(`/imports/${done.importId}/undo`, 'POST')).resolves.toEqual({ removed: 1, reopened: 0, kept: 0 });
    await expect(call('/imports')).resolves.toEqual([]);
    const { content } = await call('/transactions?q=Linha do extrato');
    expect(content.map((x: any) => [x.type, x.reversed, !!x.reversalOfId]).sort()).toEqual([['EXPENSE', true, false], ['INCOME', false, true]]);
    const again = await call('/imports/preview', 'POST', { accountId: account.id, lines: [line] });
    expect(again.lines[0].status).toBe('NEW');
  });

  it('guardar numa meta tira o valor do disponível e não deixa retirar a mais', async () => {
    const before = await call('/event-plans');
    const goal = await call('/goals', 'POST', { name: 'Viagem', targetAmount: 100, targetDate: null });
    await call(`/goals/${goal.id}/entries`, 'POST', { amount: 40, note: null });
    const after = await call('/event-plans');
    expect(after.available).toBeCloseTo(before.available - 40, 2);
    await expect(call(`/goals/${goal.id}/entries`, 'POST', { amount: -41, note: null })).rejects.toThrow('retirar mais');
    await call(`/goals/${goal.id}`, 'DELETE');
    expect((await call('/event-plans')).available).toBeCloseTo(before.available, 2);
  });

  it('a meta com prazo aparece no calendário e não vira lembrete', async () => {
    const date = new Date(Date.now() + 86_400_000).toLocaleDateString('en-CA');
    const goal = await call('/goals', 'POST', { name: 'Notebook', targetAmount: 900, targetDate: date });
    const items = await call(`/calendar?from=${date}&to=${date}&types=GOAL`);
    expect(items).toMatchObject([{ type: 'GOAL', sourceId: goal.id, title: 'Meta: Notebook', date, amount: 900, status: 'PLANNED', done: false }]);
    const reminders = await call('/reminders?ahead=7');
    expect(reminders.items.filter((r: any) => r.type === 'GOAL')).toHaveLength(0);
    await call(`/goals/${goal.id}/entries`, 'POST', { amount: 900, note: null });
    await expect(call(`/calendar?from=${date}&to=${date}&types=GOAL`)).resolves.toMatchObject([{ status: 'DONE', done: true }]);
  });
});

describe('sair de todos os aparelhos na demonstração', () => {
  it('encerra a sessão de demonstração', async () => {
    await call('/auth/login', 'POST', { email: 'a@b.com', password: 'x' });
    await call('/auth/logout-all', 'POST');
    await expect(call('/auth/me')).rejects.toMatchObject({ status: 401 });
  });
});
