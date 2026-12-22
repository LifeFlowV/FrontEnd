import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { eventPlanService, type PlanTarget } from '../services/eventPlanService';
import type { CardPurchaseLinkInput, CostItemInput, EventPlan, ExpenseInput, ReserveInput } from '../types/eventPlan';

export const useEventPlansOverview = () => useQuery({ queryKey: ['event-plans', 'overview'], queryFn: () => eventPlanService.overview() });

const detailKey = (t: PlanTarget) => ['event-plans', 'detail', t.eventId, t.occurrence];

export const useEventPlan = (target: PlanTarget) => useQuery({ queryKey: detailKey(target), queryFn: () => eventPlanService.get(target) });

export function useEventPlanMutations(target: PlanTarget) {
  const queryClient = useQueryClient();
  // Toda alteração devolve o planejamento atualizado.
  const onSuccess = (plan: EventPlan) => {
    queryClient.setQueryData(detailKey(target), plan);
    // As outras datas da série podem passar a ter de onde copiar.
    return queryClient.invalidateQueries({ queryKey: ['event-plans'], predicate: (q) => q.queryKey[1] === 'overview' || q.queryKey[3] !== target.occurrence });
  };
  const onMoney = async (plan: EventPlan) => {
    await onSuccess(plan);
    await Promise.all(['transactions', 'accounts', 'dashboard', 'reports', 'calendar', 'budgets', 'reminders', 'cards', 'invoices']
      .map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
  };
  return {
    addItem: useMutation({ mutationFn: (input: CostItemInput) => eventPlanService.addItem(target, input), onSuccess }),
    updateItem: useMutation({ mutationFn: (v: { id: string; input: CostItemInput }) => eventPlanService.updateItem(target, v.id, v.input), onSuccess }),
    removeItem: useMutation({ mutationFn: (id: string) => eventPlanService.removeItem(target, id), onSuccess: onMoney }),
    select: useMutation({ mutationFn: (id: string) => eventPlanService.select(target, id), onSuccess }),
    expense: useMutation({ mutationFn: (v: { id: string; input: ExpenseInput }) => eventPlanService.expense(target, v.id, v.input), onSuccess: onMoney }),
    linkCard: useMutation({ mutationFn: (v: { id: string; input: CardPurchaseLinkInput }) => eventPlanService.linkCard(target, v.id, v.input), onSuccess: onMoney }),
    unlinkCard: useMutation({ mutationFn: (id: string) => eventPlanService.unlinkCard(target, id), onSuccess: onMoney }),
    copyItems: useMutation({ mutationFn: () => eventPlanService.copyItems(target), onSuccess }),
    addReserve: useMutation({ mutationFn: (input: ReserveInput) => eventPlanService.addReserve(target, input), onSuccess }),
    removeReserve: useMutation({ mutationFn: (id: string) => eventPlanService.removeReserve(target, id), onSuccess }),
  };
}
