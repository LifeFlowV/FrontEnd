import type { Budget } from '../types/budget';

/** Limites do mês anterior que ainda não existem no mês aberto, só em categorias que continuam ativas. */
export function budgetsToCopy(previous: Budget[], current: Budget[], activeCategoryIds: Set<string>): Budget[] {
  const taken = new Set(current.map((b) => b.categoryId));
  return previous.filter((b) => !taken.has(b.categoryId) && activeCategoryIds.has(b.categoryId));
}
