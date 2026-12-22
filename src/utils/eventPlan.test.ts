import { describe, expect, it } from 'vitest';
import type { CostItem } from '../types/eventPlan';
import { daysLabel, groupCostItems } from './eventPlan';

const item = (id: string, optionGroup: string | null): CostItem => ({
  id, optionGroup, description: id, categoryId: null, amount: 10, selected: true, transactionId: null, transactionStatus: null, transactionAmount: null,
  cardPurchaseId: null, cardName: null, installments: null, cardTotal: null, cardPaid: null,
});

describe('groupCostItems', () => {
  it('separa itens soltos das alternativas, mantendo a ordem', () => {
    const result = groupCostItems([item('comida', null), item('onibus', 'Transporte'), item('hotel', 'Dormir'), item('app', 'Transporte')]);
    expect(result.single.map((i) => i.id)).toEqual(['comida']);
    expect(result.groups.map((g) => [g.name, g.items.map((i) => i.id)])).toEqual([['Transporte', ['onibus', 'app']], ['Dormir', ['hotel']]]);
  });
});

describe('daysLabel', () => {
  it('descreve o prazo em português', () => {
    expect([daysLabel(14), daysLabel(1), daysLabel(0), daysLabel(-1), daysLabel(-3)]).toEqual(['faltam 14 dias', 'é amanhã', 'é hoje', 'foi ontem', 'foi há 3 dias']);
  });
});
