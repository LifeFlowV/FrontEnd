import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { PrivacyPolicy } from '../features/legal/PrivacyPolicy';
import { TermsOfUse } from '../features/legal/TermsOfUse';

const DOCS = {
  privacidade: { title: 'Política de Privacidade', Body: PrivacyPolicy, other: { to: '/termos', label: 'Termos de Uso' } },
  termos: { title: 'Termos de Uso', Body: TermsOfUse, other: { to: '/privacidade', label: 'Política de Privacidade' } },
};

/** Pública: abre com ou sem sessão, e não espera o servidor. */
export function LegalPage({ doc }: { doc: keyof typeof DOCS }) {
  const { title, Body, other } = DOCS[doc];
  useEffect(() => {
    document.title = `${title} · Cronograna`;
    window.scrollTo(0, 0);
    return () => { document.title = 'Cronograna'; };
  }, [title]);
  return (
    <div className="legal">
      <header className="legal-head">
        <Link to="/" className="brand" aria-label="Cronograna, ir para o Início"><Logo size={30} /> <span>Cronograna</span></Link>
      </header>
      <main className="card">
        <h1>{title}</h1>
        <Body />
      </main>
      <p className="legal-foot"><Link to={other.to}>{other.label}</Link> · <Link to="/">Voltar ao app</Link></p>
    </div>
  );
}
