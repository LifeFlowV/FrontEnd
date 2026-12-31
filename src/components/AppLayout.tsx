import { Suspense, useEffect, useRef, useState } from 'react';
import { MessageSquare, Plus, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { FeedbackDialog } from '../features/feedback/FeedbackDialog';
import { QuickAdd } from '../features/quickAdd/QuickAdd';
import { mainNav, modules, type NavEntry } from '../routes/modules';
import { useAuth } from '../hooks/useAuth';
import { useGoogleAutoSync } from '../hooks/useGoogle';
import { useLookups } from '../hooks/useLookups';
import { Dialog } from './Dialog';
import { Logo } from './Logo';
import { ProfileMenu } from './ProfileMenu';
import { ReminderBell } from './ReminderBell';
import { InlineLoading } from './ScreenMessage';

export function AppLayout() {
  const location = useLocation();
  const { pathname } = location;
  const navigate = useNavigate();
  const { user } = useAuth();
  // Os formulários escolhem a conta padrão ao abrir, então as listas de apoio precisam estar carregadas antes.
  const lookups = useLookups();
  useGoogleAutoSync();
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  // "Abrir esta área" tira a janela da frente; um atalho traz de volta no mesmo passo.
  const [tutorialPaused, setTutorialPaused] = useState(false);
  const tutorialKey = user ? `lifeflow:tutorial-completed:${user.id}` : undefined;
  const navState = location.state as { startTutorial?: boolean; forceTutorial?: boolean } | null;
  const tour = [
    { title: 'Início', text: 'Veja quanto está livre até o fim do mês, o que vence nos próximos dias e como anda o mês. O botão Novo registra qualquer coisa de qualquer tela.', to: '/' },
    { title: 'Prepare suas finanças', text: 'Cadastre suas contas, formas de pagamento, categorias e etiquetas. Isso mantém os lançamentos organizados e facilita os filtros e relatórios.', to: '/financas/contas' },
    { title: 'Registre movimentações', text: 'Lance receitas e despesas como planejadas ou efetivadas. Use transferências para mover dinheiro entre suas próprias contas.', to: '/financas/transacoes' },
    { title: 'Acompanhe cartões e dívidas', text: 'Cadastre cartões e compras parceladas para acompanhar faturas e limite. Registre dívidas para ver parcelas, juros, pagamentos parciais e saldo restante.', to: '/financas/cartoes' },
    { title: 'Organize sua agenda', text: 'Use o calendário para compromissos e vencimentos. Crie tarefas, subtarefas e recorrências, defina prioridades e acompanhe o que foi concluído.', to: '/agenda/calendario' },
    { title: 'Analise e ajuste', text: 'Consulte relatórios financeiros, de obrigações e produtividade. Volte às categorias e configurações para ajustar sua organização e seus dados.', to: '/relatorios' },
  ];
  useEffect(() => {
    if (navState?.startTutorial && tutorialKey && (navState.forceTutorial || !localStorage.getItem(tutorialKey))) {
      setTutorialStep(0);
      setTutorialPaused(false);
      setTutorialOpen(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, navState, navigate, tutorialKey]);
  const openArea = () => {
    setTutorialOpen(false);
    setTutorialPaused(true);
    navigate(tour[tutorialStep].to);
  };
  const resumeTutorial = () => {
    setTutorialPaused(false);
    if (tutorialStep < tour.length - 1) setTutorialStep(tutorialStep + 1);
    setTutorialOpen(true);
  };
  const closeTutorial = () => {
    setTutorialPaused(false);
    setTutorialOpen(false);
    if (tutorialKey) localStorage.setItem(tutorialKey, 'true');
  };
  useEffect(() => { document.getElementById('conteudo')?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [pathname]);
  const [adding, setAdding] = useState(false);
  const [giving, setGiving] = useState(false);
  const subnav = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = subnav.current;
    const active = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (nav && active) nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);
  useEffect(() => { setAdding(false); }, [pathname]);
  const here = modules.find((m) => pathname === `/${m.path}`);
  useEffect(() => {
    const title = pathname === '/' ? 'Início' : pathname === '/tutorial' ? 'Tutorial' : here?.label;
    document.title = title ? `${title} · Cronograna` : 'Cronograna';
    return () => { document.title = 'Cronograna'; };
  }, [pathname, here]);
  const section = mainNav.find((e): e is Extract<NavEntry, { kind: 'group' }> => e.kind === 'group' && e.items.some((i) => pathname.startsWith(`/${i.path}`)));
  const [home, finance, agenda, reports] = mainNav;
  return (
    <div className="shell">
      <a className="skip-link" href="#conteudo">Ir para o conteúdo</a>

      {/* Computador: menu lateral */}
      <aside className="sidebar">
        <div className="side-head">
          <NavLink to="/" className="brand" aria-label="Cronograna, ir para o Início"><Logo size={30} /> <span>Cronograna</span></NavLink>
          <ReminderBell />
        </div>
        <button type="button" className="btn btn-primary new-btn" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> Novo</button>
        <nav className="sidenav" aria-label="Principal">
          {mainNav.map((entry) => entry.kind === 'group' ? (
            <div key={entry.key} className="side-group" role="group" aria-label={entry.label}>
              <p aria-hidden="true">{entry.label}</p>
              {entry.items.map(({ key, path, label, icon: Icon }) => (
                <NavLink key={key} to={`/${path}`} className="side-link"><Icon size={18} aria-hidden="true" /> {label}</NavLink>
              ))}
            </div>
          ) : (
            <NavLink key={entry.key} to={entry.to} end={entry.end} className="side-link"><entry.icon size={18} aria-hidden="true" /> {entry.label}</NavLink>
          ))}
        </nav>
        <button type="button" className="side-link feedback-link" onClick={() => setGiving(true)}><MessageSquare size={18} aria-hidden="true" /> Enviar opinião</button>
        <ProfileMenu />
      </aside>

      <div className="main-col">
        {/* Celular: marca, lembretes e perfil no topo; atalhos da seção logo abaixo */}
        <header className="topbar">
          <NavLink to="/" className="brand" aria-label="Cronograna, ir para o Início"><Logo size={28} /> <span>Cronograna</span></NavLink>
          <button type="button" className="feedback-pill" aria-label="Enviar opinião" onClick={() => setGiving(true)}><MessageSquare size={16} aria-hidden="true" /> <span>Opinião</span></button>
          <ReminderBell />
          <ProfileMenu />
        </header>
        {section && (
          <nav ref={subnav} className="subnav" aria-label={section.label}>
            {section.items.map(({ key, path, label }) => <NavLink key={key} to={`/${path}`}>{label}</NavLink>)}
          </nav>
        )}
        <main id="conteudo" className="content" tabIndex={-1}>
          {lookups.isLoading ? <InlineLoading label="Carregando…" /> : <Suspense fallback={<InlineLoading label="Carregando…" />}><Outlet /></Suspense>}
        </main>
      </div>

      {/* Celular: barra inferior */}
      <nav className="tabbar" aria-label="Principal no celular">
        {[home, finance].map((e) => <Tab key={e.key} entry={e} pathname={pathname} />)}
        <button type="button" className="tab-add" aria-label="Novo registro" onClick={() => setAdding(true)}><span aria-hidden="true"><Plus size={24} /></span></button>
        {[agenda, reports].map((e) => <Tab key={e.key} entry={e} pathname={pathname} />)}
      </nav>

      {tutorialPaused && (
        <div className="tour-pill" role="region" aria-label="Tutorial em pausa">
          <button type="button" className="btn btn-primary btn-sm" onClick={resumeTutorial}>{tutorialStep < tour.length - 1 ? `Continuar tutorial (${tutorialStep + 2} de ${tour.length})` : 'Voltar ao tutorial'}</button>
          <button type="button" className="icon-btn" aria-label="Encerrar tutorial" title="Encerrar tutorial" onClick={closeTutorial}><X size={18} aria-hidden="true" /></button>
        </div>
      )}

      <QuickAdd open={adding} onClose={() => setAdding(false)} />
      <FeedbackDialog open={giving} onClose={() => setGiving(false)} />
      <Dialog open={tutorialOpen} onClose={closeTutorial} title="Primeiros passos no Cronograna">
        <div className="tutorial-progress" aria-label={`Passo ${tutorialStep + 1} de ${tour.length}`}>
          <span style={{ width: `${((tutorialStep + 1) / tour.length) * 100}%` }} />
        </div>
        <p className="muted">Passo {tutorialStep + 1} de {tour.length}</p>
        <h3 className="tutorial-step-title">{tour[tutorialStep].title}</h3>
        <p>{tour[tutorialStep].text}</p>
        <div className="tutorial-tour-actions">
          <button type="button" className="btn" onClick={openArea}>Abrir esta área</button>
          <div className="dialog-actions">
            <button type="button" className="btn" onClick={closeTutorial}>Pular tutorial</button>
            {tutorialStep > 0 && <button type="button" className="btn" onClick={() => setTutorialStep((step) => step - 1)}>Voltar</button>}
            {tutorialStep < tour.length - 1 ? (
              <button type="button" className="btn btn-primary" onClick={() => setTutorialStep((step) => step + 1)}>Próximo</button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={closeTutorial}>Concluir</button>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
}

function Tab({ entry, pathname }: { entry: NavEntry; pathname: string }) {
  const Icon = entry.icon;
  const to = entry.kind === 'group' ? `/${entry.items[0].path}` : entry.to;
  const active = entry.kind === 'group' ? entry.items.some((i) => pathname.startsWith(`/${i.path}`)) : entry.to === '/' ? pathname === '/' : pathname.startsWith(entry.to);
  return (
    <Link to={to} className="tab-link" aria-current={active ? 'page' : undefined}>
      <Icon size={20} aria-hidden="true" /> <span>{entry.label}</span>
    </Link>
  );
}
