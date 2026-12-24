import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { GuestRoute, ProtectedRoute, SessionReadyRoute } from './components/RouteGuards';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { ConfirmEmailPage } from './pages/ConfirmEmailPage';
import { LoginPage } from './pages/LoginPage';
import { ModulePage } from './pages/ModulePage';
import { NotFoundPage } from './pages/NotFoundPage';
import { RegisterPage } from './pages/RegisterPage';
import { InlineLoading } from './components/ScreenMessage';
import { modules, type ModuleDef } from './routes/modules';

const LegalPage = lazy(() => import('./pages/LegalPage').then((m) => ({ default: m.LegalPage })));
const CalendarPage = lazy(() => import('./pages/CalendarPage').then((m) => ({ default: m.CalendarPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ImportStatementPage = lazy(() => import('./pages/ImportStatementPage').then((m) => ({ default: m.ImportStatementPage })));
const EventPlansPage = lazy(() => import('./pages/EventPlansPage').then((m) => ({ default: m.EventPlansPage })));
const RemindersPage = lazy(() => import('./pages/RemindersPage').then((m) => ({ default: m.RemindersPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const AccountsPage = lazy(() => import('./pages/AccountsPage').then((m) => ({ default: m.AccountsPage })));
const BudgetsPage = lazy(() => import('./pages/BudgetsPage').then((m) => ({ default: m.BudgetsPage })));
const CardsPage = lazy(() => import('./pages/CardsPage').then((m) => ({ default: m.CardsPage })));
const GoalsPage = lazy(() => import('./pages/GoalsPage').then((m) => ({ default: m.GoalsPage })));
const DebtsPage = lazy(() => import('./pages/DebtsPage').then((m) => ({ default: m.DebtsPage })));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage').then((m) => ({ default: m.CategoriesPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const TasksPage = lazy(() => import('./pages/TasksPage').then((m) => ({ default: m.TasksPage })));
const TutorialPage = lazy(() => import('./pages/TutorialPage').then((m) => ({ default: m.TutorialPage })));
const TransactionsPage = lazy(() => import('./pages/TransactionsPage').then((m) => ({ default: m.TransactionsPage })));

function pageFor(m: ModuleDef) {
  switch (m.key) {
    case 'contas': return <AccountsPage />;
    case 'transacoes': return <TransactionsPage />;
    case 'importar': return <ImportStatementPage />;
    case 'cartoes': return <CardsPage />;
    case 'dividas': return <DebtsPage />;
    case 'orcamentos': return <BudgetsPage />;
    case 'metas': return <GoalsPage />;
    case 'calendario': return <CalendarPage />;
    case 'custos': return <EventPlansPage />;
    case 'lembretes': return <RemindersPage />;
    case 'relatorios': return <ReportsPage />;
    case 'tarefas': return <TasksPage />;
    case 'categorias': return <CategoriesPage />;
    case 'configuracoes': return <SettingsPage />;
    default: return <ModulePage module={m} />;
  }
}

export default function App() {
  return (
    <Suspense fallback={<InlineLoading label="Carregando…" />}>
    <Routes>
      <Route path="/privacidade" element={<LegalPage doc="privacidade" />} />
      <Route path="/termos" element={<LegalPage doc="termos" />} />
      <Route element={<GuestRoute />}>
        <Route path="/entrar" element={<LoginPage />} />
        <Route path="/cadastro" element={<RegisterPage />} />
        <Route path="/esqueci-senha" element={<ForgotPasswordPage />} />
      </Route>
      <Route element={<SessionReadyRoute />}>
        <Route path="/redefinir-senha" element={<ResetPasswordPage />} />
        <Route path="/confirmar-email" element={<ConfirmEmailPage />} />
      </Route>
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="tutorial" element={<TutorialPage />} />
          <Route path="financas" element={<Navigate to="/financas/transacoes" replace />} />
          <Route path="agenda" element={<Navigate to="/agenda/calendario" replace />} />
          {modules.map((m) => (
            <Route
              key={m.key}
              path={m.path}
              element={pageFor(m)}
            />
          ))}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
    </Suspense>
  );
}
