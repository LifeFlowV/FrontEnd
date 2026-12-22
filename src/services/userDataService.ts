import { api } from './api';

export const userDataService = {
  export: () => api<object>('/user-data/export'),
  deleteAccount: (password: string) => api<void>('/user-data/delete', { method: 'POST', body: { password } }),
};
