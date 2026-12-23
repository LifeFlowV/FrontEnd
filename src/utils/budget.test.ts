import { describe, expect, it } from 'vitest';
import type { Budget } from '../types/budget';
import { budgetsToCopy } from './budget';

const budget = (categoryId: string, limitAmount = 100) => ({ categoryId, limitAmount }) as Budget;

describe('budgetsToCopy', () => {
  it('copia só o que falta no mês, sem sobrescrever o que já foi definido', () => {
    const result = budgetsToCopy([budget('mercado', 800), budget('lazer', 200)], [budget('mercado', 900)], new Set(['mercado', 'lazer']));
    expect(result.map((b) => [b.categoryId, b.limitAmount])).toEqual([['lazer', 200]]);
  });

  it('deixa de fora categoria que não está mais ativa', () => {
    expect(budgetsToCopy([budget('antiga')], [], new Set())).toEqual([]);
  });
});
