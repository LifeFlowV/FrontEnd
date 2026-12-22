import type { EventStatus } from './agenda';
import type { TransactionStatus } from './transaction';

export interface CostItem {
  id: string;
  description: string;
  categoryId: string | null;
  amount: number;
  /** Itens do mesmo grupo são alternativas: só o escolhido entra na estimativa. */
  optionGroup: string | null;
  selected: boolean;
  transactionId: string | null;
  transactionStatus: TransactionStatus | null;
  transactionAmount: number | null;
}

export interface ReserveEntry { id: string; amount: number; date: string; note: string | null }

export interface PlanSummary {
  eventId: string;
  title: string;
  date: string;
  status: EventStatus;
  daysUntil: number;
  estimated: number;
  paid: number;
  reserved: number;
  held: number;
  toReserve: number;
  perWeek: number | null;
}

export interface EventPlan extends PlanSummary {
  outstanding: number;
  items: CostItem[];
  reserves: ReserveEntry[];
}

export interface PlansOverview {
  consolidatedBalance: number;
  totalHeld: number;
  available: number;
  totalToReserve: number;
  events: PlanSummary[];
}

export interface CostItemInput { description: string; categoryId: string | null; amount: number; optionGroup: string | null }
export interface ExpenseInput { accountId: string; amount: number; date: string; paid: boolean }
export interface ReserveInput { amount: number; note: string | null }
