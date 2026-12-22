import { CalendarDays, PiggyBank, Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
import { Logo } from '../components/Logo';

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="auth">
      <section className="auth-brand" aria-hidden="true">
        <div className="brand"><Logo size={36} /> <span>Tempo e Troco</span></div>
        <div>
          <p className="auth-tagline">Seu dinheiro e sua rotina no mesmo lugar.</p>
          <ul className="auth-points">
            <li><span><Wallet size={18} /></span> Contas, cartões e dívidas em um só painel</li>
            <li><span><CalendarDays size={18} /></span> Compromissos e vencimentos no mesmo calendário</li>
            <li><span><PiggyBank size={18} /></span> Quanto guardar antes de cada evento</li>
          </ul>
        </div>
      </section>
      <main className="auth-panel">
        <div className="auth-card">
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
        </div>
      </main>
    </div>
  );
}
