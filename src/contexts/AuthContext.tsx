import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useEffect, useMemo, type ReactNode } from 'react';
import { onUnauthorized } from '../services/api';
import { authService } from '../services/authService';
import type { LoginInput, RegisterInput, User } from '../types/auth';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
  login: (input: LoginInput) => Promise<User>;
  /** null: falta confirmar o e-mail. */
  register: (input: RegisterInput) => Promise<User | null>;
  confirmSignup: (input: { token: string; password: string }) => Promise<User>;
  logout: () => Promise<void>;
  logoutEverywhere: () => Promise<void>;
}

export const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const meQuery = useQuery({ queryKey: ['me'], queryFn: authService.me, staleTime: Infinity });

  const loginMutation = useMutation({
    mutationFn: authService.login,
    onSuccess: (user) => queryClient.setQueryData(['me'], user),
  });
  const registerMutation = useMutation({
    mutationFn: authService.register,
    onSuccess: (user) => {
      if (user) queryClient.setQueryData(['me'], user);
    },
  });
  const confirmMutation = useMutation({
    mutationFn: ({ token, password }: { token: string; password: string }) => authService.confirmSignup(token, password),
    onSuccess: (user) => {
      // Se havia outra conta aberta neste aparelho, nada dela pode aparecer na nova.
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
      queryClient.setQueryData(['me'], user);
    },
  });
  const logoutMutation = useMutation({
    mutationFn: authService.logout,
    onSettled: () => {
      queryClient.clear();
      queryClient.setQueryData(['me'], null);
    },
  });

  // Aqui só sai se o servidor confirmar: senão a pessoa acharia que os outros aparelhos foram desconectados.
  const logoutEverywhereMutation = useMutation({
    mutationFn: authService.logoutEverywhere,
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(['me'], null);
    },
  });

  // Sessão encerrada no servidor (senha trocada em outro aparelho, por exemplo): volta para a tela de entrada.
  useEffect(
    () => onUnauthorized(() => {
      if (!queryClient.getQueryData(['me'])) return;
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
      queryClient.setQueryData(['me'], null);
    }),
    [queryClient],
  );

  const refetch = useCallback(() => void meQuery.refetch(), [meQuery]);

  const value = useMemo<AuthState>(
    () => ({
      user: meQuery.data ?? null,
      isLoading: meQuery.isLoading,
      error: meQuery.error,
      refetch,
      login: loginMutation.mutateAsync,
      register: registerMutation.mutateAsync,
      confirmSignup: confirmMutation.mutateAsync,
      logout: logoutMutation.mutateAsync,
      logoutEverywhere: logoutEverywhereMutation.mutateAsync,
    }),
    [meQuery.data, meQuery.isLoading, meQuery.error, refetch, loginMutation.mutateAsync, registerMutation.mutateAsync, confirmMutation.mutateAsync, logoutMutation.mutateAsync, logoutEverywhereMutation.mutateAsync],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
