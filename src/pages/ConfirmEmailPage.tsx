import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Field } from '../components/Field';
import { useAuth } from '../hooks/useAuth';
import { applyApiError } from '../utils/forms';
import { tokenFromHash } from '../utils/password';
import { AuthLayout } from './AuthLayout';

const schema = z.object({ password: z.string().min(1, 'Informe sua senha.') });
type FormData = z.infer<typeof schema>;

export function ConfirmEmailPage() {
  const token = tokenFromHash(useLocation().hash);
  const { confirmSignup } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string>();
  const { register, handleSubmit, setError, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async ({ password }) => {
    if (!token) return;
    setFormError(undefined);
    try {
      await confirmSignup({ token, password });
      navigate('/', { replace: true, state: { startTutorial: true } });
    } catch (error) {
      setFormError(applyApiError(error, setError, ['password']));
    }
  });

  return (
    <AuthLayout title="Confirmar e-mail" subtitle="Digite a senha que você escolheu no cadastro.">
      {token ? (
        <form onSubmit={onSubmit} noValidate>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <Field label="Senha" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
          <button className="btn btn-primary btn-block" disabled={isSubmitting}>{isSubmitting ? 'Confirmando…' : 'Confirmar e entrar'}</button>
        </form>
      ) : (
        <p className="form-error" role="alert">Este link está incompleto. Abra o link do e-mail novamente.</p>
      )}
      <p className="auth-switch"><Link to="/cadastro">Cadastrar de novo</Link> · <Link to="/entrar">Entrar</Link></p>
    </AuthLayout>
  );
}
