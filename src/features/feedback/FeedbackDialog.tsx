import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useLocation } from 'react-router-dom';
import { z } from 'zod';
import { Dialog } from '../../components/Dialog';
import { useToast } from '../../hooks/useToast';
import { api } from '../../services/api';
import { applyApiError } from '../../utils/forms';

const MAX = 2000;
const schema = z.object({
  message: z.string().trim().min(1, 'Escreva sua opinião.').max(MAX, 'Use no máximo 2.000 caracteres.'),
});
type Data = z.infer<typeof schema>;

/** "Enviar opinião": manda o texto e o nome da tela atual. Fechar sem enviar guarda o que já foi escrito. */
export function FeedbackDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const toast = useToast();
  const id = useId();
  const { pathname } = useLocation();
  const [formError, setFormError] = useState<string>();
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<Data>({ resolver: zodResolver(schema) });
  const submit = handleSubmit(async ({ message }) => {
    setFormError(undefined);
    try {
      await api<void>('/feedback', { method: 'POST', body: { message, page: pathname } });
      toast.success('Opinião enviada. Obrigado!');
      reset({ message: '' });
      onClose();
    } catch (e) { setFormError(applyApiError(e, setError, ['message'])); }
  });
  return (
    <Dialog open={open} onClose={onClose} title="Enviar opinião">
      <form onSubmit={submit} noValidate>
        {formError && <p className="form-error" role="alert">{formError}</p>}
        <div className="field">
          <label htmlFor={id}>O que você achou?</label>
          <textarea id={id} rows={6} maxLength={MAX} aria-invalid={errors.message ? true : undefined} aria-describedby={`${id}-note`} {...register('message')} />
          {errors.message
            ? <p id={`${id}-note`} className="field-error">{errors.message.message}</p>
            : <p id={`${id}-note`} className="field-hint">Um problema, uma dúvida ou uma ideia. Vai junto o nome da tela em que você está.</p>}
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={isSubmitting}>{isSubmitting ? 'Enviando…' : 'Enviar'}</button>
        </div>
      </form>
    </Dialog>
  );
}
