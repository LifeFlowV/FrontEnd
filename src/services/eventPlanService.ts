import type { CostItemInput, EventPlan, ExpenseInput, PlansOverview, ReserveInput } from '../types/eventPlan';
import { api } from './api';

const base = (eventId: string) => `/events/${encodeURIComponent(eventId)}/plan`;

export const eventPlanService = {
  overview: () => api<PlansOverview>('/event-plans'),
  get: (eventId: string) => api<EventPlan>(base(eventId)),
  addItem: (eventId: string, input: CostItemInput) => api<EventPlan>(`${base(eventId)}/items`, { method: 'POST', body: input }),
  updateItem: (eventId: string, itemId: string, input: CostItemInput) => api<EventPlan>(`${base(eventId)}/items/${itemId}`, { method: 'PUT', body: input }),
  removeItem: (eventId: string, itemId: string) => api<EventPlan>(`${base(eventId)}/items/${itemId}`, { method: 'DELETE' }),
  select: (eventId: string, itemId: string) => api<EventPlan>(`${base(eventId)}/items/${itemId}/select`, { method: 'POST' }),
  expense: (eventId: string, itemId: string, input: ExpenseInput) => api<EventPlan>(`${base(eventId)}/items/${itemId}/expense`, { method: 'POST', body: input }),
  addReserve: (eventId: string, input: ReserveInput) => api<EventPlan>(`${base(eventId)}/reserves`, { method: 'POST', body: input }),
  removeReserve: (eventId: string, reserveId: string) => api<EventPlan>(`${base(eventId)}/reserves/${reserveId}`, { method: 'DELETE' }),
};
