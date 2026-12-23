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
  /** Compra no cartão que cobriu o item. {@link cardPaid} soma as parcelas de faturas já quitadas. */
  cardPurchaseId: string | null;
  cardName: string | null;
  installments: number | null;
  cardTotal: number | null;
  cardPaid: number | null;
}

export interface ReserveEntry { id: string; amount: number; date: string; note: string | null }

export interface PlanSummary {
  eventId: string;
  /** A repetição planejada; nulo em evento sem repetição. */
  occurrenceDate: string | null;
  /** A data saiu da repetição do evento, então a reserva está liberada. */
  offSeries: boolean;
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
  /** Outra data de onde os custos podem ser copiados (só quando esta não tem nenhum). */
  copyFrom: string | null;
  items: CostItem[];
  reserves: ReserveEntry[];
}

export interface PlansOverview {
  consolidatedBalance: number;
  totalHeld: number;
  /** Parte de {@link totalHeld} guardada para contas que já vencem até o fim do mês (ou estão atrasadas). */
  totalHeldInBills?: number;
  /** Guardado nas metas de economia; também sai de {@link available}. */
  goalsSaved?: number;
  available: number;
  totalToReserve: number;
  events: PlanSummary[];
}

export interface CostItemInput { description: string; categoryId: string | null; amount: number; optionGroup: string | null }
export interface ExpenseInput { accountId: string; amount: number; date: string; paid: boolean }
export interface ReserveInput { amount: number; note: string | null }
/** Com {@code purchaseId}, vincula uma compra já lançada; sem ele, lança a compra no cartão. */
export type CardPurchaseLinkInput = { purchaseId: string } | { cardId: string; amount: number; installments: number; date: string };
