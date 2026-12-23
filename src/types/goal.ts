export interface GoalEntry { id: string; amount: number; date: string; note: string | null }

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  targetDate: string | null;
  saved: number;
  remaining: number;
  /** Quanto guardar por mês até o prazo; nulo sem prazo, com a meta alcançada ou prazo vencido. */
  perMonth: number | null;
  entries: GoalEntry[];
}

export interface GoalsOverview { totalTarget: number; totalSaved: number; goals: Goal[] }
export interface GoalInput { name: string; targetAmount: number; targetDate: string | null }
/** Positivo guarda, negativo retira. */
export interface GoalEntryInput { amount: number; note: string | null }
