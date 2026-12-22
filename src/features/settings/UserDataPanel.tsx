import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Dialog } from '../../components/Dialog';
import { Field } from '../../components/Field';
import { useAuth } from '../../hooks/useAuth';
import { useToast } from '../../hooks/useToast';
import { userDataService } from '../../services/userDataService';
import { todayISO } from '../../utils/format';
import { applyApiError } from '../../utils/forms';

const CONFIRM_WORD = 'EXCLUIR';

const schema = z.object({
  password: z.string().min(1, 'Informe sua senha.'),
  word: z.string().refine((v) => v.trim().toUpperCase() === CONFIRM_WORD, `Digite ${CONFIRM_WORD} para confirmar.`),
});
type Data = z.infer<typeof schema>;

/** Direitos da pessoa sobre os próprios dados (LGPD): levar uma cópia e apagar tudo. */
export function UserDataPanel() {
  const toast = useToast();
  const { logout } = useAuth();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [formError, setFormError] = useState<string>();
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<Data>({ resolver: zodResolver(schema) });

  const download = async () => {
    setBusy(true);
    try {
      const data = await userDataService.export();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `tempo-e-troco-dados-${todayISO()}.json`;
      // dentro do documento: no APK é o clique que abre o compartilhamento do Android
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Não foi possível gerar a cópia.');
    } finally {
      setBusy(false);
    }
  };

  const close = () => { setConfirming(false); setFormError(undefined); reset(); };

  const remove = handleSubmit(async (d) => {
    setFormError(undefined);
    try {
      await userDataService.deleteAccount(d.password);
    } catch (e) {
      setFormError(applyApiError(e, setError, ['password']));
      return;
    }
    // no APK, faz o app cancelar os avisos já agendados desta conta
    window.dispatchEvent(new Event('lifeflow:sync'));
    toast.success('Conta excluída. Seus dados foram apagados.');
    // a sessão já acabou no servidor; isto só limpa o que ficou na tela
    await logout().catch(() => undefined);
  });

  return (
    <section className="card" aria-labelledby="dados-title">
      <h2 id="dados-title">Seus dados</h2>
      <p className="muted">Baixe uma cópia de tudo o que você registrou, em um arquivo JSON.</p>
      <button type="button" className="btn" onClick={() => void download()} disabled={busy}>{busy ? 'Gerando…' : 'Baixar meus dados'}</button>
      <p className="muted" style={{ marginTop: 20 }}>Excluir a conta apaga tudo de uma vez: contas, lançamentos, cartões, dívidas, agenda e categorias. Não tem como desfazer.</p>
      <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>Excluir minha conta</button>
      <Dialog open={confirming} onClose={close} title="Excluir a conta?">
        <form onSubmit={remove} noValidate>
          <p className="muted">Tudo será apagado e não poderá ser recuperado. Se quiser guardar uma cópia, baixe seus dados antes.</p>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <Field label="Sua senha" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
          <Field label={`Digite ${CONFIRM_WORD}`} autoComplete="off" error={errors.word?.message} {...register('word')} />
          <div className="dialog-actions">
            <button type="button" className="btn" onClick={close} disabled={isSubmitting}>Cancelar</button>
            <button type="submit" className="btn btn-danger" disabled={isSubmitting}>{isSubmitting ? 'Excluindo…' : 'Excluir tudo'}</button>
          </div>
        </form>
      </Dialog>
    </section>
  );
}
