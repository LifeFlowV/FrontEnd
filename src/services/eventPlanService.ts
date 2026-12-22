import type { CardPurchaseLinkInput, CostItemInput, EventPlan, ExpenseInput, PlansOverview, ReserveInput } from '../types/eventPlan';
import { api } from './api';

/** {@code occurrence} identifica a data em eventos que se repetem. */
export interface PlanTarget { eventId: string; occurrence: string | null }

const url = ({ eventId, occurrence }: PlanTarget, path = '') =>
  `/events/${encodeURIComponent(eventId)}/plan${path}${occurrence ? `?occurrence=${encodeURIComponent(occurrence)}` : ''}`;

export const eventPlanService = {
  overview: () => api<PlansOverview>('/event-plans'),
  get: (t: PlanTarget) => api<EventPlan>(url(t)),
  addItem: (t: PlanTarget, input: CostItemInput) => api<EventPlan>(url(t, '/items'), { method: 'POST', body: input }),
  updateItem: (t: PlanTarget, itemId: string, input: CostItemInput) => api<EventPlan>(url(t, `/items/${itemId}`), { method: 'PUT', body: input }),
  removeItem: (t: PlanTarget, itemId: string) => api<EventPlan>(url(t, `/items/${itemId}`), { method: 'DELETE' }),
  select: (t: PlanTarget, itemId: string) => api<EventPlan>(url(t, `/items/${itemId}/select`), { method: 'POST' }),
  expense: (t: PlanTarget, itemId: string, input: ExpenseInput) => api<EventPlan>(url(t, `/items/${itemId}/expense`), { method: 'POST', body: input }),
  linkCard: (t: PlanTarget, itemId: string, input: CardPurchaseLinkInput) => api<EventPlan>(url(t, `/items/${itemId}/card-purchase`), { method: 'POST', body: input }),
  unlinkCard: (t: PlanTarget, itemId: string) => api<EventPlan>(url(t, `/items/${itemId}/card-purchase`), { method: 'DELETE' }),
  copyItems: (t: PlanTarget) => api<EventPlan>(url(t, '/copy'), { method: 'POST' }),
  addReserve: (t: PlanTarget, input: ReserveInput) => api<EventPlan>(url(t, '/reserves'), { method: 'POST', body: input }),
  removeReserve: (t: PlanTarget, reserveId: string) => api<EventPlan>(url(t, `/reserves/${reserveId}`), { method: 'DELETE' }),
};
