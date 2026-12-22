import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { z } from 'zod';
import { Field } from '../components/Field';
import { authService } from '../services/authService';
import { errorMessage } from '../utils/forms';
import { AuthLayout } from './AuthLayout';

const schema = z.object({ email: z.string().min(1, 'Informe seu e-mail.').email('Informe um e-mail válido.') });
type FormData = z.infer<typeof schema>;

export function ForgotPasswordPage() {
  const [formError, setFormError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async ({ email }) => {
    setFormError(undefined);
    try {
      await authService.forgotPassword(email);
      setSentTo(email);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });

  return (
    <AuthLayout title="Recuperar senha" subtitle="Enviaremos um link para você criar uma nova senha.">
      {sentTo ? (
        <p className="form-success" role="status">
          Se existir uma conta com o e-mail {sentTo}, o link chegará em alguns minutos e vale por 30 minutos. Confira também a caixa de spam.
        </p>
      ) : (
        <form onSubmit={onSubmit} noValidate>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <Field label="E-mail" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
          <button className="btn btn-primary btn-block" disabled={isSubmitting}>{isSubmitting ? 'Enviando…' : 'Enviar link'}</button>
        </form>
      )}
      <p className="auth-switch"><Link to="/entrar">Voltar para a entrada</Link></p>
    </AuthLayout>
  );
}
