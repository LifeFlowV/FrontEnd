import { Link } from 'react-router-dom';
import { GoogleCalendarPanel } from '../features/google/GoogleCalendarPanel';
import { ChangePasswordPanel } from '../features/settings/ChangePasswordPanel';
import { UserDataPanel } from '../features/settings/UserDataPanel';
import { PaymentMethodsPanel } from '../features/transactions/PaymentMethodsPanel';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';

export function SettingsPage() {
  const { user, logout, logoutEverywhere } = useAuth();
  const toast = useToast();
  const leaveEverywhere = async () => {
    try {
      await logoutEverywhere();
      toast.success('Você saiu em todos os aparelhos.');
    } catch {
      toast.error('Não foi possível sair dos outros aparelhos. Tente novamente.');
    }
  };
  return (
    <>
      <header className="page-header"><h1>Configurações</h1><p className="muted">Dados da sua conta.</p></header>
      <section className="card" aria-labelledby="perfil">
        <h2 id="perfil">Perfil</h2>
        <dl className="kv">
          <dt>Nome</dt><dd>{user?.name}</dd>
          <dt>E-mail</dt><dd>{user?.email}</dd>
          <dt>Fuso horário</dt><dd>{user?.timezone}</dd>
          <dt>Moeda</dt><dd>Real brasileiro (BRL)</dd>
        </dl>
        <button className="btn" onClick={() => void logout()}>Sair da conta</button>{' '}
        <button className="btn" onClick={() => void leaveEverywhere()}>Sair de todos os aparelhos</button>
        <p className="muted">Use se perdeu um celular ou entrou em um computador que não é seu.</p>
      </section>
      <GoogleCalendarPanel />
      <ChangePasswordPanel />
      <PaymentMethodsPanel />
      <UserDataPanel />
      <section className="card" aria-labelledby="legal-title">
        <h2 id="legal-title">Privacidade e termos</h2>
        <p><Link to="/privacidade">Política de Privacidade</Link></p>
        <p><Link to="/termos">Termos de Uso</Link></p>
      </section>
    </>
  );
}
