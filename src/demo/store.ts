/** Dados fictícios do modo demonstração, guardados só no aparelho (localStorage). */
import { addDays, addMonths, monthDay, parse, today, type Rule } from './dates';

export interface Row { id: string }
export interface Account extends Row { name: string; type: string; institution: string | null; openingBalance: number; openingDate: string; archived: boolean }
export interface Category extends Row { name: string; description: string | null; type: 'EXPENSE' | 'INCOME' | 'BOTH'; parentId: string | null; color: string | null; icon: string | null; active: boolean }
export interface Tag extends Row { name: string; color: string | null }
export interface Method extends Row { name: string; kind: string; active: boolean }
export interface Tx extends Row {
  type: 'INCOME' | 'EXPENSE' | 'TRANSFER_IN' | 'TRANSFER_OUT'; description: string; amount: number; competenceDate: string;
  dueDate: string | null; settledDate: string | null; status: 'PLANNED' | 'SETTLED' | 'CANCELED'; accountId: string;
  categoryId: string | null; paymentMethodId: string | null; notes: string | null; transferGroupId: string | null;
  reversalOfId: string | null; reversed: boolean; sourceType: 'DEBT_PAYMENT' | 'INVOICE_PAYMENT' | 'RECURRING' | null; tagIds: string[];
  importRef?: string; // linha do extrato importado
  /** Só nos pagamentos gerados: o que desfazer se a pessoa marcou por engano. */
  source?: { id: string; occurrence?: string; amount?: number; adjustment?: number };
}
export interface Goal extends Row { name: string; targetAmount: number; targetDate: string | null }
export interface GoalEntry extends Row { goalId: string; amount: number; date: string; note: string | null }
export interface Budget extends Row { categoryId: string; month: string; limitAmount: number }
export interface Card extends Row { name: string; institution: string | null; brand: string | null; creditLimit: number; closingDay: number; dueDay: number; paymentAccountId: string; active: boolean; notes: string | null }
export interface Purchase extends Row {
  cardId: string; description: string; totalAmount: number; purchaseDate: string; categoryId: string | null; notes: string | null;
  installments: { id: string; number: number; amount: number; closingDate: string; dueDate: string }[];
}
export interface InvoicePayment extends Row { invoiceId: string; accountId: string; amount: number; paidDate: string }
export interface DebtInstallment extends Row { number: number; principal: number; interest: number; adjustment: number; paid: number; dueDate: string; lastPaymentDate: string | null }
export interface Debt extends Row {
  name: string; creditor: string; categoryId: string | null; description: string | null; originalAmount: number; contractDate: string; firstDueDate: string;
  interestRate: number | null; penaltyRate: number | null; paymentMethodId: string | null; notes: string | null; installments: DebtInstallment[];
}
export interface Task extends Row {
  parentTaskId: string | null; title: string; description: string | null; date: string | null; startTime: string | null; endTime: string | null;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT'; status: 'PENDING' | 'IN_PROGRESS' | 'DONE' | 'CANCELED'; categoryId: string | null;
  notes: string | null; completedAt: string | null; tagIds: string[]; recurrence: Rule | null; doneDates: string[];
}
export interface AgendaEvent extends Row {
  title: string; description: string | null; date: string; startTime: string | null; endTime: string | null; allDay: boolean; location: string | null;
  categoryId: string | null; status: 'SCHEDULED' | 'DONE' | 'NOT_DONE' | 'CANCELED'; notes: string | null; tagIds: string[]; recurrence: Rule | null;
}
export interface Recurring extends Row {
  description: string; type: 'INCOME' | 'EXPENSE'; amount: number; accountId: string; categoryId: string | null; paymentMethodId: string | null;
  active: boolean; notes: string | null; recurrence: Rule; settled: string[];
}
export interface CostItem extends Row { eventId: string; occurrenceDate?: string | null; description: string; categoryId: string | null; amount: number; optionGroup: string | null; selected: boolean; transactionId: string | null; cardPurchaseId?: string | null }
export interface Reserve extends Row { eventId: string; occurrenceDate?: string | null; amount: number; date: string; note: string | null }

export interface Db {
  signedIn: boolean;
  userName: string;
  userEmail: string;
  accounts: Account[]; categories: Category[]; tags: Tag[]; methods: Method[]; transactions: Tx[]; budgets: Budget[];
  cards: Card[]; purchases: Purchase[]; invoicePayments: InvoicePayment[]; debts: Debt[]; tasks: Task[]; events: AgendaEvent[];
  recurring: Recurring[]; costItems: CostItem[]; reserves: Reserve[];
  reminderSettings: { eventsEnabled: boolean; eventDays: number; tasksEnabled: boolean; taskDays: number; billsEnabled: boolean; billDays: number };
  dismissedReminders: string[];
  imports?: DemoImport[];
  goals?: Goal[];
  goalEntries?: GoalEntry[];
}

/** Histórico das importações; {@code snapshot} é o lançamento como ficou, para saber se mudou depois. */
export interface DemoImport { id: string; accountId: string; createdAt: string; created: number; settled: number; items: { txId: string; settledPlanned: boolean; recurringId: string | null; snapshot: string }[] }

const KEY = 'lifeflow:demo:v1';

export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);

export const money = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

const DEFAULT_CATEGORIES: [string, Category['type'], string, string, string[]][] = [
  ['Moradia', 'EXPENSE', '#5B4BC4', 'home', ['Aluguel', 'Condomínio', 'Energia', 'Água', 'Gás', 'Internet', 'Manutenção']],
  ['Alimentação', 'EXPENSE', '#B45309', 'utensils', ['Mercado', 'Restaurante', 'Delivery', 'Lanches']],
  ['Transporte', 'EXPENSE', '#0F6E8C', 'car', ['Combustível', 'Transporte público', 'Aplicativos de transporte', 'Manutenção', 'Estacionamento']],
  ['Saúde', 'EXPENSE', '#B4234A', 'heart-pulse', ['Consultas', 'Exames', 'Farmácia', 'Plano de saúde']],
  ['Educação', 'EXPENSE', '#3B5FC0', 'graduation-cap', ['Faculdade', 'Cursos', 'Livros', 'Materiais']],
  ['Lazer', 'EXPENSE', '#8A3FB0', 'party-popper', ['Jogos', 'Cinema', 'Viagens', 'Eventos']],
  ['Pessoal', 'EXPENSE', '#A33C7C', 'user', ['Roupas', 'Calçados', 'Higiene', 'Presentes']],
  ['Tecnologia', 'EXPENSE', '#475569', 'laptop', ['Hardware', 'Software', 'Jogos', 'Assinaturas']],
  ['Renda', 'INCOME', '#14704A', 'banknote', ['Salário', 'Freelance', 'Serviços', 'Rendimentos', 'Reembolsos']],
];

export function defaultCategories(existing: Category[]): Category[] {
  const out: Category[] = [];
  for (const [name, type, color, icon, children] of DEFAULT_CATEGORIES) {
    let parent = existing.find((c) => !c.parentId && c.name === name);
    if (!parent) {
      parent = { id: newId(), name, description: null, type, parentId: null, color, icon, active: true };
      out.push(parent);
    }
    const parentId = parent.id;
    for (const child of children) {
      if (!existing.some((c) => c.parentId === parentId && c.name === child)) {
        out.push({ id: newId(), name: child, description: null, type, parentId, color, icon, active: true });
      }
    }
  }
  return out;
}

/** Fatura em que cai uma compra: fecha no dia do fechamento e vence no primeiro vencimento depois dele. */
export function invoiceDates(card: { closingDay: number; dueDay: number }, purchaseDate: string, offset: number) {
  const d = parse(purchaseDate);
  let closing = monthDay(d.getFullYear(), d.getMonth(), card.closingDay);
  if (purchaseDate >= closing) closing = addMonths(closing, 1, card.closingDay);
  closing = addMonths(closing, offset, card.closingDay);
  const c = parse(closing);
  let due = monthDay(c.getFullYear(), c.getMonth(), card.dueDay);
  if (due <= closing) due = addMonths(due, 1, card.dueDay);
  return { closingDate: closing, dueDate: due };
}

/** Divide em parcelas; os centavos que sobram entram nas primeiras, como no servidor. */
export function splitCents(total: number, parts: number): number[] {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / parts);
  const rest = cents - base * parts;
  return Array.from({ length: parts }, (_, i) => (base + (i < rest ? 1 : 0)) / 100);
}

function seed(): Db {
  const now = today();
  const categories = defaultCategories([]);
  const cat = (name: string, child: string) => {
    const parent = categories.find((c) => !c.parentId && c.name === name)!;
    return categories.find((c) => c.parentId === parent.id && c.name === child)!.id;
  };
  const methods: Method[] = ([['Dinheiro', 'CASH'], ['PIX', 'PIX'], ['Cartão de débito', 'DEBIT_CARD'], ['Cartão de crédito', 'CREDIT_CARD'], ['Boleto', 'BOLETO'],
    ['Transferência bancária', 'BANK_TRANSFER'], ['Débito automático', 'AUTO_DEBIT'], ['Carteira digital', 'DIGITAL_WALLET']] as const)
    .map(([name, kind]) => ({ id: newId(), name, kind, active: true }));
  const pix = methods[1].id;

  const checking: Account = { id: newId(), name: 'Conta corrente', type: 'CHECKING', institution: 'Banco Exemplo', openingBalance: 2350, openingDate: addMonths(now, -4), archived: false };
  const wallet: Account = { id: newId(), name: 'Carteira', type: 'CASH', institution: null, openingBalance: 180, openingDate: addMonths(now, -4), archived: false };

  const tx = (type: 'INCOME' | 'EXPENSE', description: string, amount: number, date: string, categoryId: string, settled = date <= now): Tx => ({
    id: newId(), type, description, amount, competenceDate: date, dueDate: settled ? null : date, settledDate: settled ? date : null,
    status: settled ? 'SETTLED' : 'PLANNED', accountId: checking.id, categoryId, paymentMethodId: pix, notes: null, transferGroupId: null,
    reversalOfId: null, reversed: false, sourceType: null, tagIds: [],
  });
  const transactions: Tx[] = [];
  for (let m = -3; m <= 0; m += 1) {
    const day = (d: number) => addMonths(now, m, d);
    const past = (d: number) => (day(d) > now ? now : day(d));
    transactions.push(
      tx('INCOME', 'Salário', 4200, past(5), cat('Renda', 'Salário')),
      tx('EXPENSE', 'Mercado do mês', 612.4 + m * 18, past(8), cat('Alimentação', 'Mercado')),
      tx('EXPENSE', 'Conta de luz', 148.9 + m * 7, past(12), cat('Moradia', 'Energia')),
      tx('EXPENSE', 'Combustível', 220, past(15), cat('Transporte', 'Combustível')),
      tx('EXPENSE', 'Jantar fora', 96.5 - m * 11, past(18), cat('Alimentação', 'Restaurante')),
    );
  }
  transactions.push(
    tx('EXPENSE', 'Internet', 109.9, addDays(now, 3), cat('Moradia', 'Internet'), false),
    tx('EXPENSE', 'Plano de saúde', 289, addDays(now, -2), cat('Saúde', 'Plano de saúde'), false),
    tx('INCOME', 'Freelance', 850, addDays(now, 9), cat('Renda', 'Freelance'), false),
  );

  const card: Card = { id: newId(), name: 'Cartão principal', institution: 'Banco Exemplo', brand: 'Visa', creditLimit: 5000, closingDay: 25, dueDay: 5, paymentAccountId: checking.id, active: true, notes: null };
  const buy = (description: string, total: number, parts: number, date: string, categoryId: string): Purchase => ({
    id: newId(), cardId: card.id, description, totalAmount: total, purchaseDate: date, categoryId, notes: null,
    installments: splitCents(total, parts).map((amount, i) => ({ id: newId(), number: i + 1, amount, ...invoiceDates(card, date, i) })),
  });

  const firstDue = addMonths(now, -2, 10);
  const debt: Debt = {
    id: newId(), name: 'Empréstimo pessoal', creditor: 'Banco Exemplo', categoryId: null, description: null, originalAmount: 2400, contractDate: addMonths(now, -3),
    firstDueDate: firstDue, interestRate: 1.9, penaltyRate: 2, paymentMethodId: null, notes: null,
    installments: splitCents(2400, 12).map((principal, i) => {
      const dueDate = addMonths(firstDue, i, 10);
      const paid = dueDate < now;
      return { id: newId(), number: i + 1, principal, interest: 18, adjustment: 0, paid: paid ? money(principal + 18) : 0, dueDate, lastPaymentDate: paid ? dueDate : null };
    }),
  };

  const event = (title: string, date: string, start: string | null, location: string | null, categoryId: string): AgendaEvent => ({
    id: newId(), title, description: null, date, startTime: start, endTime: null, allDay: !start, location, categoryId, status: 'SCHEDULED', notes: null, tagIds: [], recurrence: null,
  });
  const trip = event('Viagem de fim de ano', addDays(now, 24), null, 'Praia do Forte', cat('Lazer', 'Viagens'));
  const dinner = event('Jantar com a família', addDays(now, 2), '19:30', 'Casa dos pais', cat('Alimentação', 'Restaurante'));
  const events = [trip, dinner, event('Consulta médica', addDays(now, 6), '09:00', 'Clínica Central', cat('Saúde', 'Consultas'))];

  const task = (title: string, date: string | null, priority: Task['priority'], status: Task['status'] = 'PENDING'): Task => ({
    id: newId(), parentTaskId: null, title, description: null, date, startTime: null, endTime: null, priority, status, categoryId: null, notes: null,
    completedAt: status === 'DONE' ? new Date().toISOString() : null, tagIds: [], recurrence: null, doneDates: [],
  });

  const costItem = (description: string, amount: number, categoryId: string, optionGroup: string | null, selected = true): CostItem => ({
    id: newId(), eventId: trip.id, description, categoryId, amount, optionGroup, selected, transactionId: null,
  });

  return {
    signedIn: true,
    userName: 'Visitante Demo',
    userEmail: 'demonstracao@exemplo.test',
    accounts: [checking, wallet],
    categories,
    tags: [{ id: newId(), name: 'Importante', color: '#B4234A' }],
    methods,
    transactions,
    budgets: [
      { id: newId(), categoryId: cat('Alimentação', 'Mercado'), month: now.slice(0, 7), limitAmount: 800 },
      { id: newId(), categoryId: cat('Alimentação', 'Restaurante'), month: now.slice(0, 7), limitAmount: 120 },
    ],
    cards: [card],
    purchases: [
      buy('Fone de ouvido', 399.9, 4, addDays(now, -40), cat('Tecnologia', 'Hardware')),
      buy('Presentes de Natal', 320, 2, addDays(now, -6), cat('Pessoal', 'Presentes')),
    ],
    invoicePayments: [],
    debts: [debt],
    tasks: [
      task('Separar documentos da viagem', addDays(now, 4), 'HIGH'),
      task('Renovar seguro do carro', now, 'URGENT'),
      task('Comprar protetor solar', addDays(now, 10), 'NORMAL'),
      task('Pagar a diarista', addDays(now, -1), 'NORMAL', 'DONE'),
    ],
    events,
    recurring: [{
      id: newId(), description: 'Aluguel', type: 'EXPENSE', amount: 1200, accountId: checking.id, categoryId: cat('Moradia', 'Aluguel'), paymentMethodId: pix, active: true, notes: null,
      recurrence: { frequency: 'MONTHLY', interval: 1, weekdays: [], monthMode: 'DAY_OF_MONTH', monthDay: parse(addDays(now, 7)).getDate(), until: null, start: addDays(now, 7) }, settled: [],
    }],
    costItems: [
      costItem('Hospedagem (3 noites)', 900, cat('Lazer', 'Viagens'), null),
      costItem('Ônibus', 180, cat('Transporte', 'Transporte público'), 'Transporte', false),
      costItem('Carro (combustível)', 260, cat('Transporte', 'Combustível'), 'Transporte'),
      costItem('Alimentação', 350, cat('Alimentação', 'Restaurante'), null),
    ],
    reserves: [{ id: newId(), eventId: trip.id, amount: 500, date: addDays(now, -10), note: 'Primeira reserva' }],
    goals: [{ id: 'demo-goal', name: 'Reserva de emergência', targetAmount: 6000, targetDate: addMonths(now, 10) }],
    goalEntries: [{ id: newId(), goalId: 'demo-goal', amount: 400, date: addDays(now, -15), note: null }],
    reminderSettings: { eventsEnabled: true, eventDays: 3, tasksEnabled: true, taskDays: 1, billsEnabled: true, billDays: 5 },
    dismissedReminders: [],
  };
}

let cache: Db | null = null;

export function load(): Db {
  if (cache) return cache;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved) return (cache = JSON.parse(saved) as Db);
  } catch {
    /* dados ilegíveis: recomeça com o exemplo */
  }
  cache = seed();
  save();
  return cache;
}

export function save(): void {
  if (cache) localStorage.setItem(KEY, JSON.stringify(cache));
}

/** Descarta a alteração em memória quando uma regra recusa a operação no meio do caminho. */
export function discard(): void {
  cache = null;
}
