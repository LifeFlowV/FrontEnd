import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Field } from '../components/Field';
import { authService } from '../services/authService';
import { applyApiError } from '../utils/forms';
import { newPasswordSchema, passwordHint, resetTokenFromHash } from '../utils/password';
import { AuthLayout } from './AuthLayout';

const schema = z
  .object({ newPassword: newPasswordSchema, confirm: z.string() })
  .refine((d) => d.newPassword === d.confirm, { path: ['confirm'], message: 'As senhas não coincidem.' });
type FormData = z.infer<typeof schema>;

export function ResetPasswordPage() {
  const token = resetTokenFromHash(useLocation().hash);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string>();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async ({ newPassword }) => {
    if (!token) return;
    setFormError(undefined);
    try {
      await authService.resetPassword(token, newPassword);
      // Se havia uma sessão desta conta aberta aqui, o servidor a encerrou.
      await queryClient.refetchQueries({ queryKey: ['me'] });
      navigate('/entrar', { replace: true, state: { passwordReset: true } });
    } catch (error) {
      setFormError(applyApiError(error, setError, ['newPassword']));
    }
  });

  return (
    <AuthLayout title="Nova senha" subtitle="Escolha uma nova senha para sua conta.">
      {token ? (
        <form onSubmit={onSubmit} noValidate>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <Field label="Nova senha" type="password" autoComplete="new-password" hint={passwordHint} error={errors.newPassword?.message} {...register('newPassword')} />
          <Field label="Confirmar nova senha" type="password" autoComplete="new-password" error={errors.confirm?.message} {...register('confirm')} />
          <button className="btn btn-primary btn-block" disabled={isSubmitting}>{isSubmitting ? 'Salvando…' : 'Salvar nova senha'}</button>
        </form>
      ) : (
        <p className="form-error" role="alert">Este link está incompleto. Abra o link do e-mail novamente ou peça um novo.</p>
      )}
      <p className="auth-switch"><Link to="/esqueci-senha">Pedir um novo link</Link> · <Link to="/entrar">Entrar</Link></p>
    </AuthLayout>
  );
}
