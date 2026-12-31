import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Field } from '../components/Field';
import { useAuth } from '../hooks/useAuth';
import { ApiError } from '../services/api';
import { AuthLayout } from './AuthLayout';

const schema = z.object({
  email: z.string().min(1, 'Informe seu e-mail.').email('Informe um e-mail válido.'),
  password: z.string().min(1, 'Informe sua senha.'),
});
type FormData = z.infer<typeof schema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const state = useLocation().state as { from?: string; passwordReset?: boolean } | null;
  const from = state?.from ?? '/';
  const [formError, setFormError] = useState<string>();
  const [refused, setRefused] = useState(false);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (data) => {
    setFormError(undefined);
    setRefused(false);
    try {
      await login(data);
      navigate(from, { replace: true });
    } catch (error) {
      setRefused(error instanceof ApiError && error.status === 401);
      setFormError(error instanceof ApiError ? error.message : 'Algo deu errado. Tente novamente.');
    }
  });

  return (
    <AuthLayout title="Entrar" subtitle="Acesse sua conta para continuar.">
      <form onSubmit={onSubmit} noValidate>
        {state?.passwordReset && !formError && <p className="form-success" role="status">Senha redefinida. Entre com a nova senha.</p>}
        {formError && <p className="form-error" role="alert">{formError}</p>}
        {/* A mesma dica em toda recusa: assim não revela se há um cadastro esperando confirmação. */}
        {refused && (
          <div className="form-notice" role="status">
            <strong>Acabou de criar a conta?</strong> Antes de entrar, abra o link que enviamos ao seu e-mail (veja também o spam).
            Não chegou? <Link to="/cadastro">Cadastre-se de novo</Link> para receber outro.
          </div>
        )}
        <Field label="E-mail" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <Field label="Senha" type="password" autoComplete="current-password" error={errors.password?.message} {...register('password')} />
        <p className="auth-forgot"><Link to="/esqueci-senha">Esqueci minha senha</Link></p>
        <button className="btn btn-primary btn-block" disabled={isSubmitting}>{isSubmitting ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <p className="auth-switch">Ainda não tem conta? <Link to="/cadastro">Criar conta</Link></p>
      <p className="auth-legal"><Link to="/termos">Termos de Uso</Link> · <Link to="/privacidade">Política de Privacidade</Link></p>
    </AuthLayout>
  );
}
