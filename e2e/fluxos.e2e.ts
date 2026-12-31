import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'Senha-ficticia-1';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
const email = () => `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@exemplo.test`;

/** Chamada direta à API, com o mesmo cookie de sessão da página. Serve para preparar o cenário. */
async function api<T = { id: string }>(page: Page, method: string, path: string, data?: unknown): Promise<T> {
  let token = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value;
  if (!token) {
    await page.request.get('/api/auth/me');
    token = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value;
  }
  const response = await page.request.fetch(`/api${path}`, { method, data, headers: { 'X-XSRF-TOKEN': token ?? '' } });
  expect(response.ok(), `${method} ${path} -> ${response.status()} ${await response.text()}`).toBeTruthy();
  return (response.status() === 204 ? undefined : await response.json()) as T;
}

/** Conta nova já autenticada, com uma conta bancária. */
async function newPerson(page: Page) {
  await api(page, 'POST', '/auth/register', { name: 'Pessoa Teste', email: email(), password: PASSWORD });
  return api(page, 'POST', '/accounts', { name: 'Banco Teste', type: 'CHECKING', institution: null, openingBalance: 1000, openingDate: today() });
}

/** Qualquer erro de JavaScript na página derruba o teste. */
test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test('cadastrar, sair e entrar de novo', async ({ page }) => {
  const address = email();
  await page.goto('/cadastro');
  await page.getByLabel('Nome').fill('Pessoa Teste');
  await page.getByLabel('E-mail').fill(address);
  await page.getByLabel('Senha', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirmar senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page).toHaveURL(/localhost:4173\/$/);

  await api(page, 'POST', '/auth/logout');
  await page.goto('/financas/transacoes');
  await expect(page).toHaveURL(/\/entrar/);
  await page.getByLabel('E-mail').fill(address);
  await page.getByLabel('Senha').fill('senha-errada-123');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Transações', level: 1 })).toBeVisible();
});

test('lançar uma despesa', async ({ page }) => {
  await newPerson(page);
  await page.goto('/financas/transacoes');
  await page.getByRole('button', { name: 'Nova transação' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Nova transação' });
  await dialog.getByLabel('Descrição').fill('Mercado do teste');
  await dialog.getByLabel('Valor (R$)').fill('45,90');
  await expect(dialog.getByRole('radio', { name: 'Já paguei' })).toBeChecked();
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row', { name: /Mercado do teste/ })).toContainText('45,90');
});

test('o calendário mostra a lista e o mês, no computador e no celular', async ({ page }) => {
  await newPerson(page);
  await api(page, 'POST', '/tasks', { title: 'Tarefa do calendário', date: today() });
  const view = page.locator('.calendar-card .fc-view-harness');
  const height = async () => (await view.boundingBox())?.height ?? 0;

  await page.goto('/agenda/calendario');
  await page.getByRole('button', { name: 'Lista', exact: true }).click();
  await expect.poll(height).toBeGreaterThan(80);
  await expect(view.getByText('Tarefa do calendário')).toBeInViewport();
  await page.getByRole('button', { name: 'Mês', exact: true }).click();
  await expect.poll(height).toBeGreaterThan(300);
  await page.getByRole('button', { name: 'Semana', exact: true }).click();
  await expect.poll(height).toBeGreaterThan(500);
  await expect.poll(height).toBeLessThan(800); // a grade de horas continua com altura fixa
  // vindo da Lista ou do Mês, a grade de horas ainda abre às 07:00, não à meia-noite
  const scrolled = () => page.locator('.fc-timegrid-body').evaluate((e) => e.closest('.fc-scroller')!.scrollTop);
  await expect.poll(scrolled).toBeGreaterThan(200);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload(); // no celular o calendário abre direto na lista
  await expect.poll(height).toBeGreaterThan(80);
  await expect(view.getByText('Tarefa do calendário')).toBeInViewport();
});

test('pagar a fatura do cartão', async ({ page }) => {
  const account = await newPerson(page);
  const card = await api(page, 'POST', '/credit-cards', { name: 'Cartão Teste', institution: null, brand: null, creditLimit: 2000, closingDay: 25, dueDay: 5, paymentAccountId: account.id, notes: null });
  await api(page, 'POST', '/purchases', { cardId: card.id, description: 'Fone de ouvido', totalAmount: 120, installments: 1, purchaseDate: today(), categoryId: null, notes: null });
  await page.goto('/financas/cartoes');
  await page.getByRole('button', { name: 'Abrir' }).first().click();
  await page.getByRole('dialog', { name: 'Fatura' }).getByRole('button', { name: 'Pagar fatura' }).click();
  const dialog = page.getByRole('dialog', { name: 'Pagar fatura' });
  await dialog.locator('button.btn-primary').click();
  await expect(dialog).toBeHidden();
  const invoices = await api<{ status: string; remaining: number }[]>(page, 'GET', `/invoices?cardId=${card.id}`);
  expect(invoices.map((i) => [i.status, i.remaining])).toEqual([['PAID', 0]]);
});

test('planejar o custo de um evento e excluir um item a pagar', async ({ page }) => {
  await newPerson(page);
  const event = await api(page, 'POST', '/events', { title: 'Viagem do teste', description: null, date: today(), startTime: null, endTime: null, allDay: true, location: null, categoryId: null, notes: null, tagIds: [] });
  await page.goto(`/agenda/custos?evento=${event.id}`);
  await page.getByLabel('O que você vai gastar').fill('Hospedagem');
  await page.getByLabel('Valor estimado (R$)').fill('300,00');
  await page.getByRole('button', { name: 'Adicionar item' }).click();
  await expect(page.getByRole('button', { name: 'Registrar despesa de Hospedagem' })).toBeVisible();

  await page.getByLabel('Valor (R$)').fill('100,00');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByRole('button', { name: /Excluir lançamento de/ })).toBeVisible();

  await page.getByRole('button', { name: 'Registrar despesa de Hospedagem' }).click();
  const dialog = page.getByRole('dialog', { name: 'Registrar despesa: Hospedagem' });
  await dialog.getByRole('radio', { name: 'Vou pagar' }).check();
  await dialog.getByRole('button', { name: 'Registrar despesa' }).click();
  await expect(dialog).toBeHidden();

  await page.getByRole('button', { name: 'Excluir Hospedagem' }).click();
  const confirm = page.getByRole('dialog', { name: 'Excluir custo?' });
  await expect(confirm).toContainText('será cancelada');
  await confirm.getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByRole('button', { name: 'Excluir Hospedagem' })).toBeHidden();
  const { content } = await api<{ content: { description: string; status: string }[] }>(page, 'GET', '/transactions?size=20');
  expect(content.map((t) => t.status)).toEqual(['CANCELED']);
});

test('o "livre até o fim do mês" não desconta duas vezes a conta que já tem reserva', async ({ page }) => {
  const account = await newPerson(page); // saldo de R$ 1.000,00
  const event = await api(page, 'POST', '/events', { title: 'Show do teste', description: null, date: today(), startTime: null, endTime: null, allDay: true, location: null, categoryId: null, notes: null, tagIds: [] });
  const plan = await api<{ items: { id: string }[] }>(page, 'POST', `/events/${event.id}/plan/items`, { description: 'Ingresso', categoryId: null, amount: 300, optionGroup: null });
  await api(page, 'POST', `/events/${event.id}/plan/reserves`, { amount: 300, note: null });
  await api(page, 'POST', `/events/${event.id}/plan/items/${plan.items[0].id}/expense`, { accountId: account.id, amount: 300, date: today(), paid: false });
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Livre até o fim do mês' })).toContainText(/Livre até o fim do mês\s*R\$\s700,00/);
});

test('importar um extrato e desfazer', async ({ page }) => {
  await newPerson(page);
  const date = today().split('-').reverse().join('/');
  await page.goto('/financas/importar');
  await page.locator('input[type=file]').setInputFiles({
    name: 'extrato.csv', mimeType: 'text/csv',
    buffer: Buffer.from(`Data;Descrição;Valor\n${date};Padaria ficticia;-12,50\n${date};Salario ficticio;2500,00\n`, 'utf-8'),
  });
  await page.getByRole('button', { name: /Importar 2 lançamentos/ }).click();
  await expect(page.getByRole('button', { name: /Desfazer a importação/ })).toBeVisible();
  const count = async () => (await api<{ content: unknown[] }>(page, 'GET', '/transactions?size=20')).content.length;
  expect(await count()).toBe(2);

  await page.getByRole('button', { name: /Desfazer a importação/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Desfazer importação' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  // nada é apagado: cada lançamento fica estornado, com a contrapartida
  await expect.poll(count).toBe(4);
  const { content } = await api<{ content: { reversed: boolean; reversalOfId: string | null }[] }>(page, 'GET', '/transactions?size=20');
  expect(content.filter((t) => t.reversed || t.reversalOfId)).toHaveLength(4);
});

test('repetir um lançamento e trocar de mês', async ({ page }) => {
  const account = await newPerson(page);
  await api(page, 'POST', '/transactions', { type: 'EXPENSE', description: 'Academia do teste', amount: 89.9, competenceDate: today(), dueDate: null, accountId: account.id, categoryId: null, paymentMethodId: null, settled: true, settledDate: today(), notes: 'plano mensal', tagIds: [] });
  await page.goto('/financas/transacoes');
  await page.getByRole('button', { name: 'Mais ações de Academia do teste' }).click();
  await page.getByRole('button', { name: 'Repetir este lançamento' }).click();
  const dialog = page.getByRole('dialog', { name: 'Repetir lançamento' });
  await expect(dialog.getByLabel('Descrição')).toHaveValue('Academia do teste');
  await expect(dialog.getByLabel('Valor (R$)')).toHaveValue('89,90');
  await dialog.getByText('Mais detalhes').click();
  await expect(dialog.getByLabel('Observações (opcional)')).toHaveValue('plano mensal');
  await dialog.getByRole('button', { name: 'Salvar' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row', { name: /Academia do teste/ })).toHaveCount(2);

  await page.getByRole('button', { name: 'Mês anterior' }).click();
  await expect(page.getByRole('heading', { name: 'Nenhuma transação neste filtro' })).toBeVisible();
  await page.getByRole('button', { name: 'Mês atual' }).click();
  await expect(page.getByRole('row', { name: /Academia do teste/ })).toHaveCount(2);
});

test('copiar os limites do mês anterior', async ({ page }) => {
  await newPerson(page);
  const tree = await api<{ id: string; type: string; active: boolean }[]>(page, 'GET', '/categories');
  const category = tree.find((c) => c.active && c.type === 'EXPENSE')!;
  const [y, m] = today().split('-').map(Number);
  const previous = new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  await api(page, 'PUT', '/budgets', { categoryId: category.id, month: previous, limitAmount: 750 });
  await page.goto('/financas/orcamentos');
  await page.getByRole('button', { name: /Copiar 1 limite de/ }).click();
  await expect(page.getByText('Limite: R$')).toContainText('750,00');
  await expect(page.getByRole('button', { name: /Copiar 1 limite de/ })).toBeHidden();
});

test('criar uma meta, guardar e ver o desconto no início', async ({ page }) => {
  await newPerson(page); // saldo de R$ 1.000,00
  await page.goto('/financas/metas');
  await page.getByRole('button', { name: 'Criar primeira meta' }).click();
  const form = page.getByRole('dialog', { name: 'Nova meta' });
  await form.getByLabel('O que você quer juntar').fill('Viagem do teste');
  await form.getByLabel('Valor da meta (R$)').fill('900,00');
  await form.getByLabel('Até quando (opcional)').fill(today());
  await form.getByRole('button', { name: 'Criar meta' }).click();
  await expect(form).toBeHidden();

  await page.getByRole('button', { name: 'Guardar em Viagem do teste' }).click();
  const entry = page.getByRole('dialog', { name: 'Guardar em: Viagem do teste' });
  await entry.getByLabel('Valor (R$)').fill('250,00');
  await entry.getByRole('button', { name: 'Guardar' }).click();
  await expect(entry).toBeHidden();
  await expect(page.getByRole('img', { name: '27% da meta guardado' })).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Livre até o fim do mês' })).toContainText(/Livre até o fim do mês\s*R\$\s750,00/);

  await page.goto('/agenda/calendario');
  await page.locator('.calendar-card').getByText(/Meta: Viagem do teste/).click();
  const detail = page.getByRole('dialog', { name: 'Meta: Viagem do teste' });
  await expect(detail).toContainText(/R\$\s900,00 para juntar/);
  await detail.getByRole('button', { name: 'Abrir no módulo' }).click();

  await page.getByRole('button', { name: 'Excluir Viagem do teste' }).click();
  await page.getByRole('dialog', { name: 'Excluir meta?' }).getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByRole('button', { name: 'Criar primeira meta' })).toBeVisible();
});

test('enviar uma opinião', async ({ page }) => {
  await newPerson(page);
  await page.goto('/financas/transacoes');
  await page.getByRole('button', { name: 'Enviar opinião' }).click();
  const dialog = page.getByRole('dialog', { name: 'Enviar opinião' });
  await dialog.getByRole('button', { name: 'Enviar' }).click();
  await expect(dialog.getByText('Escreva sua opinião.')).toBeVisible();
  await dialog.getByLabel('O que você achou?').fill('Gostei, mas não achei o botão de pagar.');
  await dialog.getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByText('Opinião enviada. Obrigado!')).toBeVisible();
  await expect(dialog).toBeHidden();
});

test('sair de todos os aparelhos desconecta o outro', async ({ page, browser }) => {
  const address = email();
  await api(page, 'POST', '/auth/register', { name: 'Pessoa Teste', email: address, password: PASSWORD });
  const otherContext = await browser.newContext({ baseURL: 'http://localhost:4173' });
  const other = await otherContext.newPage();
  await api(other, 'GET', '/auth/me').catch(() => {});
  await api(other, 'POST', '/auth/login', { email: address, password: PASSWORD });

  await page.goto('/configuracoes');
  await page.getByRole('button', { name: 'Sair de todos os aparelhos' }).click();
  await expect(page).toHaveURL(/\/entrar/);

  await other.goto('/configuracoes');
  await expect(other).toHaveURL(/\/entrar/);
  await otherContext.close();
});

test('desfazer uma conta recorrente paga por engano e excluí-la', async ({ page }) => {
  const account = await newPerson(page);
  await api(page, 'POST', '/recurring', { type: 'EXPENSE', description: 'Internet do teste', amount: 100, accountId: account.id, categoryId: null, paymentMethodId: null, startDate: today(), recurrence: { frequency: 'MONTHLY', interval: 1, weekdays: [], monthMode: 'DAY_OF_MONTH', monthDay: null, until: null }, notes: null });
  await page.goto('/financas/transacoes');
  await page.getByRole('button', { name: 'Pagar próxima' }).click();
  await page.getByRole('button', { name: 'Mais ações de Internet do teste' }).click();
  await page.getByRole('button', { name: 'Desfazer pagamento' }).click();
  await page.getByRole('dialog', { name: 'Desfazer pagamento?' }).getByRole('button', { name: 'Desfazer pagamento' }).click();
  await expect(page.getByText('Pagamento desfeito.')).toBeVisible();
  const balance = async () => (await api<{ currentBalance: number }>(page, 'GET', `/accounts/${account.id}`)).currentBalance;
  expect(await balance()).toBe(1000);

  await page.getByRole('button', { name: 'Pagar próxima' }).click();
  await expect.poll(balance).toBe(900);
  await page.getByRole('button', { name: 'Excluir Internet do teste' }).click();
  await page.getByRole('dialog', { name: 'Excluir obrigação?' }).getByRole('button', { name: 'Excluir' }).click();
  await expect(page.getByText('Nenhuma obrigação recorrente.')).toBeVisible();
});

test('tocar num horário vazio do calendário abre a janela de criar', async ({ page, browser }) => {
  await newPerson(page);
  await page.goto('/agenda/calendario');
  const slot = async (target: Page) => {
    const lane = target.locator('.fc-timegrid-slot-lane[data-time="10:00:00"]');
    const box = (await lane.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const first = await slot(page);
  await page.mouse.click(first.x, first.y);
  await expect(page.getByRole('dialog', { name: 'Criar no calendário' })).toBeVisible();

  const phone = await browser.newContext({ baseURL: 'http://localhost:4173', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, storageState: await page.context().storageState() });
  const small = await phone.newPage();
  small.on('pageerror', (error) => { throw error; });
  await small.goto('/agenda/calendario');
  await small.getByRole('button', { name: 'Dia', exact: true }).click();
  const second = await slot(small);
  await small.touchscreen.tap(second.x, second.y);
  await expect(small.getByRole('dialog', { name: 'Criar no calendário' })).toBeVisible();
  await phone.close();
});
