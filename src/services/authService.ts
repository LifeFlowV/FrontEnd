import type { LoginInput, RegisterInput, User } from '../types/auth';
import { ApiError, api } from './api';

export const authService = {
  /** Retorna null quando não há sessão ativa (401). Também serve para o servidor emitir o cookie CSRF. */
  async me(): Promise<User | null> {
    try {
      return await api<User>('/auth/me');
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null;
      throw error;
    }
  },
  login: (input: LoginInput) => api<User>('/auth/login', { method: 'POST', body: input }),
  /** Devolve null quando o servidor pede a confirmação por e-mail (202): a conta só nasce no link. */
  register: (input: RegisterInput) => api<User | null>('/auth/register', { method: 'POST', body: input }),
  confirmSignup: (token: string, password: string) => api<User>('/auth/register/confirm', { method: 'POST', body: { token, password } }),
  forgotPassword: (email: string) => api<void>('/auth/password/forgot', { method: 'POST', body: { email } }),
  resetPassword: (token: string, newPassword: string) => api<void>('/auth/password/reset', { method: 'POST', body: { token, newPassword } }),
  logout: () => api<void>('/auth/logout', { method: 'POST' }),
  logoutEverywhere: () => api<void>('/auth/logout-all', { method: 'POST' }),
};
