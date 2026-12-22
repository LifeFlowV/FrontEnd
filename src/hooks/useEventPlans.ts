import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { eventPlanService } from '../services/eventPlanService';
import type { CostItemInput, EventPlan, ExpenseInput, ReserveInput } from '../types/eventPlan';

export const useEventPlansOverview = () => useQuery({ queryKey: ['event-plans', 'overview'], queryFn: () => eventPlanService.overview() });

export const useEventPlan = (eventId: string | null) =>
  useQuery({ queryKey: ['event-plans', 'detail', eventId], queryFn: () => eventPlanService.get(eventId!), enabled: !!eventId });

export function useEventPlanMutations(eventId: string) {
  const queryClient = useQueryClient();
  // Toda alteração devolve o planejamento atualizado.
  const onSuccess = (plan: EventPlan) => {
    queryClient.setQueryData(['event-plans', 'detail', eventId], plan);
    return queryClient.invalidateQueries({ queryKey: ['event-plans', 'overview'] });
  };
  const onExpense = async (plan: EventPlan) => {
    await onSuccess(plan);
    await Promise.all(['transactions', 'accounts', 'dashboard', 'reports', 'calendar', 'budgets', 'reminders'].map((k) => queryClient.invalidateQueries({ queryKey: [k] })));
  };
  return {
    addItem: useMutation({ mutationFn: (input: CostItemInput) => eventPlanService.addItem(eventId, input), onSuccess }),
    updateItem: useMutation({ mutationFn: (v: { id: string; input: CostItemInput }) => eventPlanService.updateItem(eventId, v.id, v.input), onSuccess }),
    removeItem: useMutation({ mutationFn: (id: string) => eventPlanService.removeItem(eventId, id), onSuccess }),
    select: useMutation({ mutationFn: (id: string) => eventPlanService.select(eventId, id), onSuccess }),
    expense: useMutation({ mutationFn: (v: { id: string; input: ExpenseInput }) => eventPlanService.expense(eventId, v.id, v.input), onSuccess: onExpense }),
    addReserve: useMutation({ mutationFn: (input: ReserveInput) => eventPlanService.addReserve(eventId, input), onSuccess }),
    removeReserve: useMutation({ mutationFn: (id: string) => eventPlanService.removeReserve(eventId, id), onSuccess }),
  };
}
