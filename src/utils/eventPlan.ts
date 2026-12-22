import type { CostItem } from '../types/eventPlan';

/** Itens soltos (sempre contam) e grupos de alternativas, na ordem em que foram criados. */
export function groupCostItems(items: CostItem[]): { single: CostItem[]; groups: { name: string; items: CostItem[] }[] } {
  const groups = new Map<string, CostItem[]>();
  const single: CostItem[] = [];
  items.forEach((item) => {
    if (!item.optionGroup) { single.push(item); return; }
    const list = groups.get(item.optionGroup);
    if (list) list.push(item); else groups.set(item.optionGroup, [item]);
  });
  return { single, groups: [...groups].map(([name, list]) => ({ name, items: list })) };
}

/** Endereço do planejamento; em evento que se repete, leva a data junto. */
export const planLink = (eventId: string, occurrence: string | null) =>
  `/agenda/custos?evento=${eventId}${occurrence ? `&data=${occurrence}` : ''}`;

export function daysLabel(days: number): string {
  if (days === 0) return 'é hoje';
  if (days === 1) return 'é amanhã';
  if (days === -1) return 'foi ontem';
  return days > 0 ? `faltam ${days} dias` : `foi há ${-days} dias`;
}
