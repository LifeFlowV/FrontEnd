import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { ErrorScreen, LoadingScreen } from './ScreenMessage';

function useAuthGate() {
  const auth = useAuth();
  if (auth.isLoading) return <LoadingScreen />;
  if (auth.error) return <ErrorScreen message={auth.error.message} onRetry={auth.refetch} />;
  return null;
}

export function ProtectedRoute() {
  const gate = useAuthGate();
  const { user } = useAuth();
  const location = useLocation();
  if (gate) return gate;
  if (!user) return <Navigate to="/entrar" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export function GuestRoute() {
  const gate = useAuthGate();
  const { user } = useAuth();
  const location = useLocation();
  if (gate) return gate;
  // Assim que o login termina, quem redireciona é esta guarda: ela precisa levar à página que a pessoa pediu.
  if (user) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/'} replace />;
  return <Outlet />;
}

/** Para páginas que valem com ou sem sessão: espera o servidor responder, pois é aí que vem o cookie CSRF. */
export function SessionReadyRoute() {
  const gate = useAuthGate();
  return gate ?? <Outlet />;
}
