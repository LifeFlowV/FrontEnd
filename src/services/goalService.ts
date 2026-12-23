import type { Goal, GoalEntryInput, GoalInput, GoalsOverview } from '../types/goal';
import { api } from './api';

const url = (id: string, path = '') => `/goals/${encodeURIComponent(id)}${path}`;

export const goalService = {
  overview: () => api<GoalsOverview>('/goals'),
  create: (input: GoalInput) => api<Goal>('/goals', { method: 'POST', body: input }),
  update: (id: string, input: GoalInput) => api<Goal>(url(id), { method: 'PUT', body: input }),
  remove: (id: string) => api<void>(url(id), { method: 'DELETE' }),
  addEntry: (id: string, input: GoalEntryInput) => api<Goal>(url(id, '/entries'), { method: 'POST', body: input }),
  removeEntry: (id: string, entryId: string) => api<Goal>(url(id, `/entries/${encodeURIComponent(entryId)}`), { method: 'DELETE' }),
};
