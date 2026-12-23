import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { goalService } from '../services/goalService';
import type { GoalEntryInput, GoalInput } from '../types/goal';

export const useGoals = () => useQuery({ queryKey: ['goals'], queryFn: () => goalService.overview() });

export function useGoalMutations() {
  const queryClient = useQueryClient();
  // O guardado nas metas muda o "disponível", que vem junto do resumo dos eventos; a meta com prazo está no calendário.
  const onSuccess = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['goals'] }),
    queryClient.invalidateQueries({ queryKey: ['event-plans'] }),
    queryClient.invalidateQueries({ queryKey: ['calendar'] }),
  ]);
  return {
    create: useMutation({ mutationFn: (input: GoalInput) => goalService.create(input), onSuccess }),
    update: useMutation({ mutationFn: (v: { id: string; input: GoalInput }) => goalService.update(v.id, v.input), onSuccess }),
    remove: useMutation({ mutationFn: (id: string) => goalService.remove(id), onSuccess }),
    addEntry: useMutation({ mutationFn: (v: { id: string; input: GoalEntryInput }) => goalService.addEntry(v.id, v.input), onSuccess }),
    removeEntry: useMutation({ mutationFn: (v: { id: string; entryId: string }) => goalService.removeEntry(v.id, v.entryId), onSuccess }),
  };
}
