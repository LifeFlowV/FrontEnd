import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Dialog } from '../../components/Dialog';
import { useGoogleDisconnect, useGoogleStatus, useGoogleSync } from '../../hooks/useGoogle';
import { useToast } from '../../hooks/useToast';
import { googleService } from '../../services/googleService';

const RETURN_MESSAGES: Record<string, { ok: boolean; text: string }> = {
  conectado: { ok: true, text: 'Google Agenda conectado. Sincronizando seus compromissos.' },
  cancelado: { ok: false, text: 'A conexão foi cancelada. Nada mudou.' },
  'sem-permissao': { ok: false, text: 'Para sincronizar, marque o acesso à agenda na tela do Google.' },
  erro: { ok: false, text: 'Não foi possível conectar ao Google. Tente de novo.' },
};

const message = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function GoogleCalendarPanel() {
  const toast = useToast();
  const { data: status } = useGoogleStatus();
  const sync = useGoogleSync();
  const disconnect = useGoogleDisconnect();
  const [params, setParams] = useSearchParams();
  const [leaving, setLeaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const shown = useRef(false);

  // Volta da tela do Google: avisa uma vez e limpa o endereço.
  useEffect(() => {
    const outcome = params.get('google');
    if (!outcome || shown.current) return;
    shown.current = true;
    const result = RETURN_MESSAGES[outcome];
    if (result) toast[result.ok ? 'success' : 'error'](result.text);
    setParams((p) => { p.delete('google'); return p; }, { replace: true });
  }, [params, setParams, toast]);

  if (!status?.available) return null;

  const connect = async () => {
    setLeaving(true);
    try {
      const { url } = await googleService.connect();
      window.location.assign(url);
    } catch (e) {
      setLeaving(false);
      toast.error(message(e, 'Não foi possível abrir o Google.'));
    }
  };

  const syncNow = () => sync.mutate(undefined, {
    onSuccess: (r) => {
      if (r.failed) toast.error(`${r.failed} compromisso(s) não puderam ser sincronizados.`);
      else toast.success('Agenda sincronizada.');
    },
    onError: (e) => toast.error(message(e, 'Não foi possível sincronizar.')),
  });

  const leave = () => disconnect.mutate(undefined, {
    onSuccess: () => { setConfirming(false); toast.success('Google Agenda desconectado.'); },
    onError: (e) => toast.error(message(e, 'Não foi possível desconectar.')),
  });

  return (
    <section className="card" aria-labelledby="google-title">
      <h2 id="google-title">Google Agenda</h2>
      <p className="muted">Seus compromissos aparecem nos dois lados, do último mês até seis meses à frente. O que você muda ou apaga em um, muda ou apaga no outro. Tarefas e contas não são enviadas.</p>
      {status.connected ? (
        <>
          <dl className="kv">
            <dt>Conta</dt><dd>{status.email ?? 'Google'}</dd>
            <dt>Última sincronização</dt><dd>{sync.isPending ? 'Sincronizando…' : status.lastSyncAt ? when(status.lastSyncAt) : 'Ainda não sincronizou'}</dd>
          </dl>
          {status.error && !sync.isPending && <p className="form-error" role="alert">{status.error}</p>}
          <div className="button-row">
            {status.needsReconnect
              ? <button type="button" className="btn btn-primary" onClick={() => void connect()} disabled={leaving}>{leaving ? 'Abrindo o Google…' : 'Conectar de novo'}</button>
              : <button type="button" className="btn btn-primary" onClick={syncNow} disabled={sync.isPending}>{sync.isPending ? 'Sincronizando…' : 'Sincronizar agora'}</button>}
            <button type="button" className="btn" onClick={() => setConfirming(true)}>Desconectar</button>
          </div>
        </>
      ) : (
        <button type="button" className="btn btn-primary" onClick={() => void connect()} disabled={leaving}>{leaving ? 'Abrindo o Google…' : 'Conectar Google Agenda'}</button>
      )}
      <Dialog open={confirming} onClose={() => setConfirming(false)} title="Desconectar o Google Agenda?">
        <p className="muted">A sincronização para. Os compromissos que já estão no Cronograna e no Google continuam onde estão.</p>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={() => setConfirming(false)}>Cancelar</button>
          <button type="button" className="btn btn-danger" onClick={leave} disabled={disconnect.isPending}>Desconectar</button>
        </div>
      </Dialog>
    </section>
  );
}
